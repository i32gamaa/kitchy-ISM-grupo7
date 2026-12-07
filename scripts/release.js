#!/usr/bin/env node
/**
 * Publica una versión nueva de Kitchy con un solo comando:
 *
 *   npm run release -- --notes "Qué hay de nuevo"          (actualización obligatoria)
 *   npm run release -- --notes "..." --soft                (aviso solo a quien tenga una versión antigua)
 *   npm run release -- --dry-run                           (muestra qué haría, sin tocar nada)
 *   npm run release -- --skip-tests                        (no pasa tsc/jest antes de compilar)
 *
 * Qué hace, en orden: sube versionCode/versionName (gradle, APP_VERSION_CODE y appsettings),
 * pasa tsc + jest, compila el APK release (arm64), lo sube como GitHub Release al repo público
 * indicado en scripts/release.config.json y deja el DownloadUrl apuntando a «latest», que no cambia.
 * Si algo falla ANTES de publicar, deja los ficheros como estaban. Los commits/push los haces tú.
 *
 * Requisitos únicos: GitHub CLI instalado y `gh auth login` hecho (ver GUIA_RELEASE.md).
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const lib = require('./release-lib');

const root = path.join(__dirname, '..');
const files = {
  gradle: path.join(root, 'android/app/build.gradle'),
  appConst: path.join(root, 'src/services/appUpdateService.ts'),
  settings: path.join(root, 'backend/Kitchy.API/appsettings.json'),
};
const ASSET = 'Kitchy.apk';

const args = process.argv.slice(2);
const flag = f => args.includes(f);
const opt = f => {
  const i = args.indexOf(f);
  return i >= 0 ? args[i + 1] : undefined;
};

function fail(msg) {
  console.error(`\n✖ ${msg}`);
  process.exit(1);
}

function run(cmd, cmdArgs, cwd = root, label = cmd) {
  console.log(`\n▶ ${label}`);
  const r = spawnSync(cmd, cmdArgs, { cwd, stdio: 'inherit', shell: true });
  return r.status === 0;
}

// Tras instalar gh con winget la terminal abierta puede no tener el PATH nuevo: se prueba la ruta típica
const GH_WINDOWS = 'C:/Program Files/GitHub CLI/gh.exe';
const GH = process.platform === 'win32' && fs.existsSync(GH_WINDOWS) ? `"${GH_WINDOWS}"` : 'gh';

function ghAvailable() {
  const r = spawnSync(GH, ['auth', 'status'], { shell: true, encoding: 'utf8' });
  return r.status === 0;
}

const config = JSON.parse(fs.readFileSync(path.join(__dirname, 'release.config.json'), 'utf8'));
const repo = config.releasesRepo;
if (!repo || repo.includes('TU_USUARIO')) {
  fail('Edita scripts/release.config.json y pon en "releasesRepo" tu repo público de APKs (usuario/repo).');
}

const originals = Object.fromEntries(Object.entries(files).map(([k, p]) => [k, fs.readFileSync(p, 'utf8')]));
const restore = () => Object.entries(files).forEach(([k, p]) => fs.writeFileSync(p, originals[k]));

const current = lib.readGradleVersion(originals.gradle);
const next = { code: current.code + 1, name: lib.nextVersionName(current.name) };
const notes = opt('--notes') || 'Mejoras y correcciones.';
const force = !flag('--soft');
const downloadUrl = lib.latestDownloadUrl(repo, ASSET);

console.log(`Versión actual: ${current.name} (${current.code})  →  nueva: ${next.name} (${next.code})`);
console.log(`Actualización ${force ? 'OBLIGATORIA' : 'opcional (--soft)'} · Notas: ${notes}`);
console.log(`Se publicará en: https://github.com/${repo}/releases  ·  URL fija: ${downloadUrl}`);
if (flag('--dry-run')) {
  console.log('\n(dry-run: no se ha modificado nada)');
  process.exit(0);
}

// Un APK firmado con la clave de depuración (pública) no debe publicarse como actualización oficial
const gradleProps = path.join(os.homedir(), '.gradle', 'gradle.properties');
if (!fs.existsSync(gradleProps) || !fs.readFileSync(gradleProps, 'utf8').includes('KITCHY_RELEASE_STORE_FILE')) {
  fail('Falta la firma de release (KITCHY_RELEASE_* en ~/.gradle/gradle.properties). Ver GUIA_RELEASE.md.');
}

if (!ghAvailable()) fail('GitHub CLI no está listo. Instálalo y haz `gh auth login` (ver GUIA_RELEASE.md).');

// 1. Subir versiones
fs.writeFileSync(files.gradle, lib.updateGradle(originals.gradle, next.code, next.name));
fs.writeFileSync(files.appConst, lib.updateAppVersionConst(originals.appConst, next.code));
fs.writeFileSync(
  files.settings,
  lib.updateAppSettings(originals.settings, { code: next.code, name: next.name, notes, downloadUrl, force }),
);

// 2. Verificar
if (!flag('--skip-tests')) {
  if (!run('npx', ['tsc', '--noEmit'], root, 'tsc --noEmit')) {
    restore();
    fail('tsc falla: no se publica nada (ficheros restaurados).');
  }
  if (!run('npx', ['jest', '--runInBand', '--forceExit'], root, 'jest')) {
    restore();
    fail('Los tests fallan: no se publica nada (ficheros restaurados).');
  }
}

// 3. Compilar
const gradlew = process.platform === 'win32' ? '.\\gradlew.bat' : './gradlew';
if (!run(gradlew, ['assembleRelease', '-PreactNativeArchitectures=arm64-v8a'], path.join(root, 'android'), 'gradle assembleRelease')) {
  restore();
  fail('La compilación falla: no se publica nada (ficheros restaurados).');
}
const built = path.join(root, 'android/app/build/outputs/apk/release/app-release.apk');
if (!fs.existsSync(built)) {
  restore();
  fail('No encuentro el APK compilado.');
}

// 4. Subir (el asset se llama siempre igual para que la URL «latest» sea fija)
const tmp = path.join(os.tmpdir(), ASSET);
fs.copyFileSync(built, tmp);
const tag = `v${next.name}-${next.code}`;
const ok = run(
  GH,
  ['release', 'create', tag, `"${tmp}"`, '--repo', repo, '--title', `"Kitchy ${next.name}"`, '--notes', `"${notes.replace(/"/g, "'")}"`, '--latest'],
  root,
  `gh release create ${tag}`,
);
if (!ok) {
  restore();
  fail('No se pudo publicar la release (ficheros restaurados). Comprueba `gh auth status` y que el repo existe.');
}

console.log(`
✔ Publicada la versión ${next.name} (${next.code}).
  APK: ${downloadUrl}

Falta solo esto (lo haces tú):
  1. git add -A && git commit -m "Versión ${next.name}" && git push
  2. Esperar a que Render termine el despliegue ("Live") y comprobar /api/app/version → latestVersionCode ${next.code}
Los usuarios verán el aviso al abrir Kitchy.`);
