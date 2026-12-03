#!/usr/bin/env node
/**
 * Auditoría visual automática en un dispositivo Android REAL (tablet/móvil conectado por USB).
 *
 * Por qué: los fallos de layout (texto cortado, botones que se salen de la tarjeta, citas aplastadas, formularios
 * tapados por el teclado) no los detectan los tests de Jest porque no hay motor de layout. Esta herramienta rota el
 * dispositivo, recorre las pestañas principales, saca una captura de cada pantalla y analiza la jerarquía de vistas de
 * Android (uiautomator) buscando problemas medibles:
 *
 *   OFFSCREEN   elemento con parte fuera de la pantalla en horizontal
 *   CLIPPED     hijo que se sale (>2 px) del ancho de su contenedor: contenido cortado
 *   SQUASHED    texto aplastado en una columna estrecha (p. ej. "Jua/n")
 *   OVERLAP     dos controles pulsables que se solapan
 *   TINY_TOUCH  control pulsable menor de 40 dp
 *
 * Uso:  npm run ui:audit                 (todas las pestañas en vertical y horizontal)
 *       npm run ui:audit -- --device ID  (si hay varios dispositivos)
 *       npm run ui:audit -- --only landscape --screens Cocinar,Hogares
 *
 * Requisitos: la app abierta y con sesión iniciada. Deja las capturas y report.md en ui-audit/<fecha>/.
 */
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

// ------------------------------------------------------------------ utilidades adb
function findAdb() {
  const sdk =
    process.env.ANDROID_HOME ||
    process.env.ANDROID_SDK_ROOT ||
    (process.env.LOCALAPPDATA &&
      path.join(process.env.LOCALAPPDATA, 'Android', 'Sdk'));
  const exe = process.platform === 'win32' ? 'adb.exe' : 'adb';
  if (sdk && fs.existsSync(path.join(sdk, 'platform-tools', exe)))
    return path.join(sdk, 'platform-tools', exe);
  return 'adb';
}
const ADB = findAdb();
const args = process.argv.slice(2);
const opt = (name, def) => {
  const i = args.indexOf('--' + name);
  return i >= 0 && args[i + 1] ? args[i + 1] : def;
};

function adb(device, ...a) {
  return execFileSync(ADB, ['-s', device, ...a], {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'ignore'],
  });
}
function adbBuf(device, ...a) {
  return execFileSync(ADB, ['-s', device, ...a], {
    maxBuffer: 64 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'ignore'],
  });
}
const sleep = ms =>
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

function pickDevice() {
  const wanted = opt('device');
  const list = execFileSync(ADB, ['devices'], { encoding: 'utf8' })
    .split(/\r?\n/)
    .slice(1)
    .map(l => l.trim().split(/\s+/))
    .filter(([id, st]) => id && st === 'device')
    .map(([id]) => id);
  if (list.length === 0)
    throw new Error('No hay dispositivos conectados (adb devices vacío).');
  if (wanted) {
    if (!list.includes(wanted))
      throw new Error(
        `El dispositivo ${wanted} no está conectado. Disponibles: ${list.join(
          ', ',
        )}`,
      );
    return wanted;
  }
  const physical = list.filter(d => !d.startsWith('emulator-'));
  return physical[0] || list[0];
}

// TINY_TOUCH es solo un aviso: hitSlop amplía la zona táctil sin cambiar los límites visibles que mide uiautomator.
// El resto (OFFSCREEN, CLIPPED, SQUASHED, OVERLAP) son errores de diseño y hacen fallar el comando.
const WARNING_TYPES = new Set(['TINY_TOUCH']);
const isError = i => !WARNING_TYPES.has(i.type);

// ------------------------------------------------------------------ jerarquía de vistas
function dumpHierarchy(device) {
  adb(device, 'shell', 'uiautomator', 'dump', '/sdcard/kitchy_ui.xml');
  return adbBuf(device, 'exec-out', 'cat', '/sdcard/kitchy_ui.xml').toString(
    'utf8',
  );
}

function decode(s) {
  return s
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&#10;/g, '\n');
}

/** Parser mínimo del XML de uiautomator: devuelve un árbol {children, bounds, text, ...} */
function parseTree(xml) {
  const root = { children: [], bounds: null };
  const stack = [root];
  const tagRe = /<(\/?)node\b([^>]*?)(\/?)>/g;
  let m;
  while ((m = tagRe.exec(xml))) {
    const [, closing, attrs, selfClose] = m;
    if (closing) {
      stack.pop();
      continue;
    }
    const get = k => {
      const r = new RegExp(`\\b${k}="([^"]*)"`).exec(attrs);
      return r ? decode(r[1]) : '';
    };
    const b = /\[(-?\d+),(-?\d+)\]\[(-?\d+),(-?\d+)\]/.exec(get('bounds'));
    const node = {
      cls: get('class'),
      text: get('text'),
      desc: get('content-desc'),
      id: get('resource-id'),
      clickable: get('clickable') === 'true',
      scrollable: get('scrollable') === 'true',
      bounds: b ? { x1: +b[1], y1: +b[2], x2: +b[3], y2: +b[4] } : null,
      children: [],
      parent: stack[stack.length - 1],
    };
    stack[stack.length - 1].children.push(node);
    if (!selfClose) stack.push(node);
  }
  return root;
}

function* walk(node, depth = 0) {
  for (const c of node.children) {
    yield [c, depth];
    yield* walk(c, depth + 1);
  }
}

const w = n => (n.bounds ? n.bounds.x2 - n.bounds.x1 : 0);
const h = n => (n.bounds ? n.bounds.y2 - n.bounds.y1 : 0);
const label = n =>
  (n.text || n.desc || n.id || n.cls.split('.').pop() || '?')
    .replace(/\s+/g, ' ')
    .slice(0, 40);
const inHorizontalScroller = n => {
  for (let p = n.parent; p && p.bounds; p = p.parent)
    if (p.scrollable && /HorizontalScrollView/.test(p.cls)) return true;
  return false;
};

/** Reglas de análisis. `screen` = {width, height, density} del dispositivo en la orientación actual. */
function analyze(tree, screen) {
  const issues = [];
  const nodes = [...walk(tree)]
    .map(([n]) => n)
    .filter(n => n.bounds && w(n) > 0 && h(n) > 0);
  const tolerance = 2;

  for (const n of nodes) {
    // OFFSCREEN: parte del elemento fuera de la pantalla en horizontal (salvo dentro de scrolls horizontales)
    if (
      !inHorizontalScroller(n) &&
      (n.bounds.x1 < -tolerance || n.bounds.x2 > screen.width + tolerance)
    ) {
      issues.push({
        type: 'OFFSCREEN',
        node: n,
        detail: `x ${n.bounds.x1}..${n.bounds.x2} (pantalla 0..${screen.width})`,
      });
    }

    // CLIPPED: hijo más ancho que su contenedor
    const p = n.parent;
    if (
      p &&
      p.bounds &&
      !inHorizontalScroller(n) &&
      p.cls &&
      !/ScrollView$/.test(p.cls) &&
      (n.text || n.desc || n.clickable)
    ) {
      const over = Math.max(
        p.bounds.x1 - n.bounds.x1,
        n.bounds.x2 - p.bounds.x2,
      );
      if (over > tolerance && w(p) > 0 && w(p) < screen.width * 0.98) {
        issues.push({
          type: 'CLIPPED',
          node: n,
          detail: `se sale ${over}px de «${label(p)}» (${w(p)}px de ancho)`,
        });
      }
    }

    // SQUASHED: texto en una columna muy estrecha (alto >> ancho con pocas letras por línea)
    if (
      n.text &&
      /TextView|Text/.test(n.cls) &&
      n.text.replace(/\s/g, '').length >= 4
    ) {
      const charsPerLine = (w(n) / (screen.density * 8)) | 0; // ~8dp por carácter
      if (charsPerLine <= 3 && h(n) > w(n) * 1.8) {
        issues.push({
          type: 'SQUASHED',
          node: n,
          detail: `${w(n)}x${h(n)}px para «${n.text.slice(0, 20)}»`,
        });
      }
    }

    // TINY_TOUCH: control pulsable demasiado pequeño
    if (n.clickable && !n.scrollable) {
      const dp = Math.min(w(n), h(n)) / screen.density;
      if (dp < 40 && dp > 0)
        issues.push({
          type: 'TINY_TOUCH',
          node: n,
          detail: `${dp.toFixed(0)} dp (mínimo recomendado 40-48)`,
        });
    }
  }

  // OVERLAP: controles pulsables hermanos que se solapan
  const clickable = nodes.filter(n => n.clickable && !n.scrollable);
  for (let i = 0; i < clickable.length; i++) {
    for (let j = i + 1; j < clickable.length; j++) {
      const a = clickable[i];
      const b = clickable[j];
      if (a.parent !== b.parent) continue;
      const ix =
        Math.min(a.bounds.x2, b.bounds.x2) - Math.max(a.bounds.x1, b.bounds.x1);
      const iy =
        Math.min(a.bounds.y2, b.bounds.y2) - Math.max(a.bounds.y1, b.bounds.y1);
      if (ix > 6 && iy > 6) {
        const inter = ix * iy;
        if (inter / Math.min(w(a) * h(a), w(b) * h(b)) > 0.4) {
          issues.push({
            type: 'OVERLAP',
            node: a,
            detail: `solapa con «${label(b)}»`,
          });
        }
      }
    }
  }
  return dedupe(issues);
}

function dedupe(issues) {
  const seen = new Set();
  return issues.filter(i => {
    const key = `${i.type}|${label(i.node)}|${i.node.bounds.x1},${
      i.node.bounds.y1
    }`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

// ------------------------------------------------------------------ navegación
function displaySize(device) {
  const out = adb(device, 'shell', 'wm', 'size');
  const m = /Physical size: (\d+)x(\d+)/.exec(out);
  const o = /Override size: (\d+)x(\d+)/.exec(out);
  const [W, H] = (o || m).slice(1).map(Number);
  const dm = /Physical density: (\d+)/.exec(
    adb(device, 'shell', 'wm', 'density'),
  ) || [0, 320];
  const over = /Override density: (\d+)/.exec(
    adb(device, 'shell', 'wm', 'density'),
  );
  const density = (over ? +over[1] : +dm[1]) / 160;
  return { W, H, density };
}

function setRotation(device, landscape) {
  adb(
    device,
    'shell',
    'settings',
    'put',
    'system',
    'accelerometer_rotation',
    '0',
  );
  adb(
    device,
    'shell',
    'settings',
    'put',
    'system',
    'user_rotation',
    landscape ? '1' : '0',
  );
  sleep(1800);
}

function screenshot(device, file) {
  fs.writeFileSync(file, adbBuf(device, 'exec-out', 'screencap', '-p'));
}

/** Pulsa el primer elemento visible con ese texto o descripción. Devuelve false si no existe. */
function tapText(device, text) {
  const tree = parseTree(dumpHierarchy(device));
  const target = [...walk(tree)]
    .map(([n]) => n)
    .find(n => n.bounds && (n.text === text || n.desc === text));
  if (!target) return false;
  const cx = Math.round((target.bounds.x1 + target.bounds.x2) / 2);
  const cy = Math.round((target.bounds.y1 + target.bounds.y2) / 2);
  adb(device, 'shell', 'input', 'tap', String(cx), String(cy));
  sleep(1100);
  return true;
}

// ------------------------------------------------------------------ ejecución
const ALL_SCREENS = ['Inicio', 'Lista', 'Cocinar', 'Hogares'];

function main() {
  const device = pickDevice();
  const only = opt('only'); // portrait | landscape
  const screens = (
    opt('screens') ? opt('screens').split(',') : ALL_SCREENS
  ).map(s => s.trim());
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const outDir = path.join(process.cwd(), 'ui-audit', stamp);
  fs.mkdirSync(outDir, { recursive: true });

  const original = {
    auto: adb(
      device,
      'shell',
      'settings',
      'get',
      'system',
      'accelerometer_rotation',
    ).trim(),
    rot: adb(
      device,
      'shell',
      'settings',
      'get',
      'system',
      'user_rotation',
    ).trim(),
  };
  console.log(`Dispositivo: ${device}\nSalida: ${outDir}\n`);

  const report = [];
  const orientations = [
    ['vertical', false],
    ['horizontal', true],
  ].filter(
    ([name]) =>
      !only ||
      (only === 'landscape' ? name === 'horizontal' : name === 'vertical'),
  );
  const base = displaySize(device);

  try {
    for (const [oriName, landscape] of orientations) {
      setRotation(device, landscape);
      const portraitFirst = base.H >= base.W; // wm size es el de la orientación natural
      const width = landscape === portraitFirst ? base.H : base.W;
      const height = landscape === portraitFirst ? base.W : base.H;
      const screen = { width, height, density: base.density };

      for (const name of screens) {
        if (!tapText(device, name)) {
          console.log(
            `  [${oriName}] ${name}: no se encontró la pestaña (¿sesión iniciada y barra visible?)`,
          );
          report.push({ oriName, name, skipped: true, issues: [] });
          continue;
        }
        const file = path.join(outDir, `${oriName}-${name}.png`);
        screenshot(device, file);
        const issues = analyze(parseTree(dumpHierarchy(device)), screen);
        report.push({ oriName, name, file, issues });
        const errors = issues.filter(isError);
        const warnings = issues.length - errors.length;
        console.log(
          `  [${oriName}] ${name}: ${
            errors.length === 0 ? 'OK' : errors.length + ' error(es)'
          }${warnings ? ` (+${warnings} aviso(s) de tamaño táctil)` : ''}`,
        );
        for (const i of errors.slice(0, 8))
          console.log(
            `      ${i.type.padEnd(10)} «${label(i.node)}» ${i.detail}`,
          );
      }
    }
  } finally {
    // Dejar la rotación como estaba
    try {
      adb(
        device,
        'shell',
        'settings',
        'put',
        'system',
        'user_rotation',
        original.rot === 'null' ? '0' : original.rot,
      );
      adb(
        device,
        'shell',
        'settings',
        'put',
        'system',
        'accelerometer_rotation',
        original.auto === 'null' ? '1' : original.auto,
      );
    } catch (e) {
      // ignorar
    }
  }

  const md = [
    '# Auditoría visual',
    '',
    `Dispositivo: ${device} · ${stamp}`,
    '',
  ];
  let total = 0;
  let totalWarnings = 0;
  for (const r of report) {
    total += r.issues.filter(isError).length;
    totalWarnings += r.issues.filter(i => !isError(i)).length;
    md.push(`## ${r.oriName} · ${r.name}${r.skipped ? ' (omitida)' : ''}`);
    if (r.file) md.push(`![](${path.basename(r.file)})`);
    if (r.issues.length === 0)
      md.push(r.skipped ? '' : 'Sin problemas detectados.');
    for (const i of r.issues)
      md.push(
        `- ${isError(i) ? '**ERROR**' : 'aviso'} ${i.type} «${label(
          i.node,
        )}»: ${i.detail}`,
      );
    md.push('');
  }
  fs.writeFileSync(path.join(outDir, 'report.md'), md.join('\n'));
  console.log(
    `\n${
      total === 0 ? 'Sin errores de diseño.' : total + ' error(es) de diseño.'
    } ${totalWarnings} aviso(s). Informe: ${path.join(outDir, 'report.md')}`,
  );
  process.exit(total === 0 ? 0 : 1);
}

if (require.main === module) {
  try {
    main();
  } catch (e) {
    console.error(e.message);
    process.exit(2);
  }
}

module.exports = {
  parseTree,
  analyze,
  walk,
  isError,
  tapText,
  screenshot,
  dumpHierarchy,
  setRotation,
  pickDevice,
  adb,
  sleep,
};
