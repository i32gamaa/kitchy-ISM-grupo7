/**
 * Funciones puras del script de publicación (sin tocar disco ni red) para poder testearlas.
 *
 * Por qué se tocan 3 sitios a la vez: la app (APP_VERSION_CODE), el APK (versionCode de gradle) y
 * el backend (appsettings) tienen que decir lo mismo, o el aviso de actualización entra en bucle
 * (la app descarga un APK que sigue siendo «antiguo» y vuelve a pedir actualizar).
 */

/** «1.2» → «1.3». Si el formato no es X.Y, se añade «.1» para no romper nada. */
function nextVersionName(name) {
  const m = /^(\d+)\.(\d+)$/.exec(String(name).trim());
  return m ? `${m[1]}.${Number(m[2]) + 1}` : `${String(name).trim()}.1`;
}

function readGradleVersion(gradleText) {
  const code = /versionCode\s+(\d+)/.exec(gradleText);
  const name = /versionName\s+"([^"]+)"/.exec(gradleText);
  if (!code || !name) throw new Error('No encuentro versionCode/versionName en build.gradle');
  return { code: Number(code[1]), name: name[1] };
}

function updateGradle(text, code, name) {
  return text
    .replace(/versionCode\s+\d+/, `versionCode ${code}`)
    .replace(/versionName\s+"[^"]+"/, `versionName "${name}"`);
}

function updateAppVersionConst(text, code) {
  if (!/APP_VERSION_CODE\s*=\s*\d+/.test(text)) throw new Error('No encuentro APP_VERSION_CODE');
  return text.replace(/APP_VERSION_CODE\s*=\s*\d+/, `APP_VERSION_CODE = ${code}`);
}

/**
 * Actualiza el bloque AppUpdate de appsettings.json.
 * `force` = true → todos los usuarios deben actualizar (Min = Latest); false → aviso no bloqueante
 * para quien ya tenga una versión soportada.
 */
function updateAppSettings(jsonText, { code, name, notes, downloadUrl, force }) {
  const data = JSON.parse(jsonText);
  const prev = data.AppUpdate || {};
  data.AppUpdate = {
    ...prev,
    LatestVersionCode: code,
    MinSupportedVersionCode: force ? code : prev.MinSupportedVersionCode ?? code,
    VersionName: name,
    DownloadUrl: downloadUrl || prev.DownloadUrl,
    Notes: notes ?? prev.Notes,
  };
  return JSON.stringify(data, null, 2) + '\n';
}

/** URL fija que siempre apunta al APK de la última release (no cambia entre versiones). */
function latestDownloadUrl(repo, assetName) {
  return `https://github.com/${repo}/releases/latest/download/${assetName}`;
}

module.exports = {
  nextVersionName,
  readGradleVersion,
  updateGradle,
  updateAppVersionConst,
  updateAppSettings,
  latestDownloadUrl,
};
