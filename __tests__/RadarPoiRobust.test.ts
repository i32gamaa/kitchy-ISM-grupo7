import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  SupermarketPoiService,
  OVERPASS_ENDPOINTS,
} from '../src/services/supermarketPoiService';

// Punto de prueba lejos de la lista fija de supermercados
const HOME = { latitude: 37.9, longitude: -4.7 };
const NEAR = { latitude: 37.9001, longitude: -4.7 }; // ~11 m

const osmResponse = (lat: number, lon: number) => ({
  ok: true,
  json: async () => ({
    elements: [
      { id: 1, lat, lon, tags: { name: 'Jamón', shop: 'supermarket' } },
    ],
  }),
});

describe('Radar: detección de supermercados robusta', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    SupermarketPoiService.lastOnlineOk = false;
  });

  it('usa la primera respuesta válida aunque otros servidores fallen o devuelvan HTML', async () => {
    (globalThis as any).fetch = jest.fn((url: string) => {
      if (url.includes('private.coffee'))
        return Promise.resolve({
          ok: true,
          json: async () => {
            throw new Error('no es JSON');
          },
        });
      if (url.includes('kumi')) return Promise.reject(new Error('timeout'));
      return Promise.resolve(osmResponse(NEAR.latitude, NEAR.longitude));
    });
    const res = await SupermarketPoiService.findNearbySupermarket(HOME, 150);
    expect(res?.supermarket.name).toBe('Jamón');
    expect(res!.distanceMeters).toBeLessThan(50);
    expect((globalThis as any).fetch).toHaveBeenCalledTimes(
      OVERPASS_ENDPOINTS.length,
    );
    expect(SupermarketPoiService.lastOnlineOk).toBe(true);
  });

  it('si ningún servidor responde, no inventa nada y lo indica', async () => {
    (globalThis as any).fetch = jest.fn(() => Promise.reject(new Error('offline')));
    expect(
      await SupermarketPoiService.findNearbySupermarket(HOME, 150),
    ).toBeNull();
    expect(SupermarketPoiService.lastOnlineOk).toBe(false);
  });

  it('recuerda en caché lo que vio en línea y lo detecta después sin red', async () => {
    (globalThis as any).fetch = jest.fn(() =>
      Promise.resolve(osmResponse(NEAR.latitude, NEAR.longitude)),
    );
    await SupermarketPoiService.findNearbySupermarket(HOME, 150);

    (globalThis as any).fetch = jest.fn(() => Promise.reject(new Error('offline')));
    const res = await SupermarketPoiService.findNearbySupermarket(HOME, 150);
    expect(res?.supermarket.name).toBe('Jamón');
    expect((globalThis as any).fetch).not.toHaveBeenCalled(); // resuelto desde la caché
  });

  it('un supermercado guardado por el usuario se detecta sin red', async () => {
    (globalThis as any).fetch = jest.fn(() => Promise.reject(new Error('offline')));
    await SupermarketPoiService.addCustomSupermarket(NEAR, 'Mi súper');
    const res = await SupermarketPoiService.findNearbySupermarket(HOME, 150);
    expect(res?.supermarket.name).toBe('Mi súper');
  });

  it('diagnose devuelve el más cercano aunque esté fuera de los 150 m', async () => {
    const FAR = { latitude: 37.9025, longitude: -4.7 }; // ~278 m
    (globalThis as any).fetch = jest.fn(() =>
      Promise.resolve(osmResponse(FAR.latitude, FAR.longitude)),
    );
    const d = await SupermarketPoiService.diagnose(HOME);
    expect(d.onlineOk).toBe(true);
    expect(d.nearest?.name).toBe('Jamón');
    expect(d.nearest!.distanceMeters).toBeGreaterThan(150);
    expect(
      await SupermarketPoiService.findNearbySupermarket(HOME, 150),
    ).toBeNull();
  });
});
