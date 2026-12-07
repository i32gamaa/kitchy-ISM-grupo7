export {};
declare const require: (m: string) => any;
const lib = require('../scripts/release-lib');

describe('release-lib', () => {
  it('sube el nombre de versión', () => {
    expect(lib.nextVersionName('1.2')).toBe('1.3');
    expect(lib.nextVersionName('1.9')).toBe('1.10');
    expect(lib.nextVersionName('2')).toBe('2.1');
  });

  it('lee y actualiza gradle sin tocar el resto', () => {
    const g = 'defaultConfig {\n  versionCode 3\n  versionName "1.2"\n  other 3\n}';
    expect(lib.readGradleVersion(g)).toEqual({ code: 3, name: '1.2' });
    const out = lib.updateGradle(g, 4, '1.3');
    expect(out).toContain('versionCode 4');
    expect(out).toContain('versionName "1.3"');
    expect(out).toContain('other 3');
  });

  it('actualiza APP_VERSION_CODE y falla si no existe', () => {
    expect(lib.updateAppVersionConst('export const APP_VERSION_CODE = 3;', 4)).toBe(
      'export const APP_VERSION_CODE = 4;',
    );
    expect(() => lib.updateAppVersionConst('nada', 4)).toThrow();
  });

  it('appsettings: forzada fija Min = Latest; soft conserva Min', () => {
    const base = JSON.stringify({ A: 1, AppUpdate: { LatestVersionCode: 3, MinSupportedVersionCode: 3, DownloadUrl: 'x' } });
    const forced = JSON.parse(lib.updateAppSettings(base, { code: 4, name: '1.3', notes: 'n', downloadUrl: 'u', force: true }));
    expect(forced.AppUpdate).toMatchObject({ LatestVersionCode: 4, MinSupportedVersionCode: 4, VersionName: '1.3', DownloadUrl: 'u', Notes: 'n' });
    const soft = JSON.parse(lib.updateAppSettings(base, { code: 4, name: '1.3', force: false }));
    expect(soft.AppUpdate).toMatchObject({ LatestVersionCode: 4, MinSupportedVersionCode: 3, DownloadUrl: 'x' });
    expect(soft.A).toBe(1);
  });

  it('la URL de descarga es fija (latest)', () => {
    expect(lib.latestDownloadUrl('me/kitchy-releases', 'Kitchy.apk')).toBe(
      'https://github.com/me/kitchy-releases/releases/latest/download/Kitchy.apk',
    );
  });
});
