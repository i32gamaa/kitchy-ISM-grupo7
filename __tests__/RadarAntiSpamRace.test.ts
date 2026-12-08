import { AppState, PermissionsAndroid, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Geolocation from '@react-native-community/geolocation';
import notifee from '@notifee/react-native';
import {
  SupermarketRadarService,
  STORAGE_LAST_RADAR_ALERT_KEY,
  RADAR_COOLDOWN_MS,
} from '../src/services/supermarketRadarService';
import { KitchyAlert } from '../src/services/kitchyAlert';

const geo = Geolocation as unknown as { watchPosition: jest.Mock };
const nf = notifee as unknown as Record<string, jest.Mock>;

// ~35 m de un supermercado de la base offline
const NEAR = { latitude: 37.8823, longitude: -4.793 };

beforeAll(() => {
  (globalThis as any).fetch = jest.fn(() => Promise.reject(new Error('offline')));
});

/**
 * Regresión: un usuario recibía decenas de avisos idénticos del mismo súper en pocos segundos.
 * Causa: las lecturas de GPS llegan en ráfaga y se evaluaban en paralelo; todas pasaban la comprobación del
 * cooldown antes de que ninguna anotara la hora del aviso.
 */
describe('Radar: anti-spam bajo concurrencia', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    (Platform as any).OS = 'android';
    (AppState as any).currentState = 'background';
    await AsyncStorage.clear();
    await SupermarketRadarService.handleLogoutCleanup();
    await SupermarketRadarService.resetCooldown();
    jest.spyOn(PermissionsAndroid, 'check').mockResolvedValue(true);
    jest.spyOn(KitchyAlert, 'show').mockImplementation(() => {});
  });
  afterEach(() => jest.restoreAllMocks());

  const alertCalls = () =>
    nf.displayNotification.mock.calls.filter(
      ([arg]) => arg?.android?.channelId === 'kitchy-radar-alerts',
    );

  test('10 lecturas simultáneas junto al mismo súper generan UN solo aviso', async () => {
    const results = await Promise.all(
      Array.from({ length: 10 }, () =>
        SupermarketRadarService.evaluateLocation(NEAR, 3, jest.fn()),
      ),
    );

    expect(results.filter(r => r.triggered)).toHaveLength(1);
    expect(alertCalls()).toHaveLength(1);
  });

  test('pasar por 4 supermercados distintos seguidos solo avisa del primero', async () => {
    const spots = [
      NEAR,
      { latitude: 37.8847, longitude: -4.7892 },
      { latitude: 37.88, longitude: -4.78 },
      { latitude: 37.89, longitude: -4.77 },
    ];
    const results = await Promise.all(
      spots.map(c => SupermarketRadarService.evaluateLocation(c, 3, jest.fn())),
    );

    expect(results.filter(r => r.triggered).length).toBeLessThanOrEqual(1);
    expect(alertCalls().length).toBeLessThanOrEqual(1);
  });

  test('pasada 1 hora vuelve a avisar (de otro o del mismo súper)', async () => {
    await SupermarketRadarService.evaluateLocation(NEAR, 3, jest.fn());
    await AsyncStorage.setItem(
      STORAGE_LAST_RADAR_ALERT_KEY,
      String(Date.now() - RADAR_COOLDOWN_MS - 1000),
    );

    const again = await SupermarketRadarService.evaluateLocation(NEAR, 3, jest.fn());

    expect(again.triggered).toBe(true);
    expect(alertCalls()).toHaveLength(2);
  });

  test('un valor de cooldown corrupto no desactiva el anti-spam', async () => {
    await AsyncStorage.setItem(STORAGE_LAST_RADAR_ALERT_KEY, 'basura');
    // Sin hora válida guardada y sin respaldo en memoria: se permite el primero…
    const first = await SupermarketRadarService.evaluateLocation(NEAR, 3, jest.fn());
    expect(first.triggered).toBe(true);
    // …pero el segundo ya queda bloqueado, porque se vuelve a anotar una hora válida
    const second = await SupermarketRadarService.evaluateLocation(NEAR, 3, jest.fn());
    expect(second.triggered).toBe(false);
  });

  test('si AsyncStorage falla al guardar, el cooldown se mantiene en memoria', async () => {
    jest.spyOn(AsyncStorage, 'setItem').mockRejectedValue(new Error('disco lleno'));
    jest.spyOn(AsyncStorage, 'getItem').mockResolvedValue(null);

    const first = await SupermarketRadarService.evaluateLocation(NEAR, 3, jest.fn());
    const second = await SupermarketRadarService.evaluateLocation(NEAR, 3, jest.fn());

    expect(first.triggered).toBe(true);
    expect(second.triggered).toBe(false);
  });

  test('el aviso usa un id fijo: un segundo aviso sustituye al anterior en vez de apilarse', async () => {
    await SupermarketRadarService.evaluateLocation(NEAR, 3, jest.fn());

    expect(alertCalls()[0][0].id).toBe('kitchy-radar-alert');
  });

  test('dos sincronizaciones simultáneas crean un solo vigilante de GPS', async () => {
    (AppState as any).currentState = 'active';
    const sync = () =>
      SupermarketRadarService.syncTrackingState({
        isAuthenticated: true,
        pendingCount: 2,
        activeHouseId: 'h1',
        dispatch: jest.fn(),
      });

    await Promise.all([sync(), sync(), sync()]);

    expect(geo.watchPosition).toHaveBeenCalledTimes(1);
  });
});
