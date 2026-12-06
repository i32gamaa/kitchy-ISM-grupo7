/**
 * La URL del backend depende de la compilación: en desarrollo se usa localhost (con `adb reverse`) y en release,
 * el APK que se reparte, el servidor publicado por https (Android bloquea http en release).
 */
describe('API_BASE_URL', () => {
  const originalDev = (globalThis as any).__DEV__;
  afterEach(() => {
    (globalThis as any).__DEV__ = originalDev;
    jest.resetModules();
  });

  it('usa localhost en desarrollo', () => {
    (globalThis as any).__DEV__ = true;
    jest.isolateModules(() => {
      expect(require('../src/services/api').API_BASE_URL).toBe('http://localhost:5066');
    });
  });

  it('usa el servidor publicado por https en release', () => {
    (globalThis as any).__DEV__ = false;
    jest.isolateModules(() => {
      const { API_BASE_URL, PRODUCTION_API_URL } = require('../src/services/api');
      expect(API_BASE_URL).toBe(PRODUCTION_API_URL);
      expect(API_BASE_URL.startsWith('https://')).toBe(true);
    });
  });
});
