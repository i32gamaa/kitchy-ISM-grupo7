#!/usr/bin/env node
/**
 * Recrea los puentes `adb reverse` de TODOS los dispositivos Android conectados (tablet, móvil, emulador).
 *
 * Por qué: la app llama a http://localhost:5066 (API) y a Metro (8081/8082) a través del cable USB. Esos puentes se
 * pierden cada vez que se reconecta el USB o se reinicia adb, y entonces el login falla con "No se pudo conectar con
 * el servidor". Con varios dispositivos conectados, `adb reverse` a secas falla ("more than one device"), por eso
 * se hace uno a uno con `-s <id>`.
 *
 * Uso: npm run adb:reverse
 */
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const PORTS = [8081, 8082, 5066];

function findAdb() {
  const sdk = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT || (process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Android', 'Sdk'));
  const exe = process.platform === 'win32' ? 'adb.exe' : 'adb';
  if (sdk) {
    const candidate = path.join(sdk, 'platform-tools', exe);
    if (fs.existsSync(candidate)) return candidate;
  }
  return 'adb'; // en el PATH
}

const adb = findAdb();
let devices;
try {
  devices = execFileSync(adb, ['devices'], { encoding: 'utf8' })
    .split(/\r?\n/)
    .slice(1)
    .map((l) => l.trim().split(/\s+/))
    .filter(([id, state]) => id && state === 'device')
    .map(([id]) => id);
} catch (e) {
  console.error('No se pudo ejecutar adb. ¿Está platform-tools en el PATH o ANDROID_HOME definido?');
  process.exit(1);
}

if (devices.length === 0) {
  console.error('No hay dispositivos conectados (adb devices vacío). Conecta el USB y acepta la depuración.');
  process.exit(1);
}

for (const id of devices) {
  for (const port of PORTS) {
    try {
      execFileSync(adb, ['-s', id, 'reverse', `tcp:${port}`, `tcp:${port}`], { stdio: 'ignore' });
    } catch (e) {
      console.error(`  ! ${id}: no se pudo crear el puente ${port}`);
    }
  }
  const list = execFileSync(adb, ['-s', id, 'reverse', '--list'], { encoding: 'utf8' }).trim().split(/\r?\n/).filter(Boolean);
  console.log(`${id}: ${list.length} puentes -> ${list.map((l) => l.split(/\s+/).pop()).join(', ')}`);
}
