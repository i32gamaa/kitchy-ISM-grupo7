import { APP_VERSION_CODE, fetchAppVersion, isUpdateRequired } from '../src/services/appUpdateService';

// Node (Jest) expone estas APIs; el tsconfig de la app no incluye los tipos de Node
declare const require: (m: string) => any;
declare const __dirname: string;
const fs = require('fs');
const path = require('path');

const info = (min: number) => ({ latestVersionCode: min, minSupportedVersionCode: min, downloadUrl: 'https://x' });

describe('actualización obligatoria', () => {
  it('exige actualizar solo si la versión instalada es menor que la mínima', () => {
    expect(isUpdateRequired(info(3), 2)).toBe(true);
    expect(isUpdateRequired(info(2), 2)).toBe(false);
    expect(isUpdateRequired(info(1), 2)).toBe(false);
  });

  it('no bloquea si no se pudo consultar al servidor', () => {
    expect(isUpdateRequired(null, 1)).toBe(false);
  });

  it('fetchAppVersion devuelve null ante un fallo de red o una respuesta inválida', async () => {
    const original = globalThis.fetch;
    globalThis.fetch = jest.fn().mockRejectedValue(new Error('offline')) as any;
    expect(await fetchAppVersion()).toBeNull();
    globalThis.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => ({}) }) as any;
    expect(await fetchAppVersion()).toBeNull();
    globalThis.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ latestVersionCode: 5, minSupportedVersionCode: 4, downloadUrl: 'u' }),
    }) as any;
    expect((await fetchAppVersion())?.minSupportedVersionCode).toBe(4);
    globalThis.fetch = original;
  });

  it('la constante JS coincide con versionCode de Gradle y con appsettings', () => {
    const gradle = fs.readFileSync(path.join(__dirname, '../android/app/build.gradle'), 'utf8');
    expect(Number(/versionCode (\d+)/.exec(gradle)![1])).toBe(APP_VERSION_CODE);
    const settings = JSON.parse(fs.readFileSync(path.join(__dirname, '../backend/Kitchy.API/appsettings.json'), 'utf8'));
    expect(settings.AppUpdate.LatestVersionCode).toBe(APP_VERSION_CODE);
  });
});
