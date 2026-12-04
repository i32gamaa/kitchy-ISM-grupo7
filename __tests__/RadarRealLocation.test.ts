import { AppState, PermissionsAndroid, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Geolocation from '@react-native-community/geolocation';
import notifee from '@notifee/react-native';
import { SupermarketRadarService } from '../src/services/supermarketRadarService';
import { KitchyAlert } from '../src/services/kitchyAlert';

const geo = Geolocation as unknown as {
  watchPosition: jest.Mock;
  clearWatch: jest.Mock;
};
const nf = notifee as unknown as Record<string, jest.Mock>;

// Coordenadas a ~35 m de un supermercado de la base offline (Mercadona Gran Vía Parque)
const NEAR_SUPERMARKET = { coords: { latitude: 37.8823, longitude: -4.793 } };
const FAR_AWAY = { coords: { latitude: 40.4168, longitude: -3.7038 } };

// Sin red real: el radar consulta Overpass y los tests no deben depender de internet
beforeAll(() => {
  (globalThis as any).fetch = jest.fn(() =>
    Promise.reject(new Error('offline')),
  );
});

describe('Radar con ubicación real (Geolocation + Notifee)', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    (Platform as any).OS = 'android';
    (AppState as any).currentState = 'active';
    await AsyncStorage.clear();
    await SupermarketRadarService.handleLogoutCleanup();
    jest.spyOn(PermissionsAndroid, 'check').mockResolvedValue(true);
    jest.spyOn(KitchyAlert, 'show').mockImplementation(() => {});
  });
  afterEach(() => jest.restoreAllMocks());

  const start = (pendingCount = 2, dispatch = jest.fn()) =>
    SupermarketRadarService.syncTrackingState({
      isAuthenticated: true,
      pendingCount,
      activeHouseId: 'h1',
      dispatch,
    });

  test('con sesión, radar activo y productos pendientes arranca watchPosition con filtro de 100 m', async () => {
    await start();

    expect(geo.watchPosition).toHaveBeenCalledTimes(1);
    expect(geo.watchPosition.mock.calls[0][2]).toMatchObject({
      distanceFilter: 100,
    });
    expect(SupermarketRadarService.isMonitoring()).toBe(true);
  });

  test('no duplica el watcher en cambios sucesivos de la lista', async () => {
    await start(2);
    await start(3);

    expect(geo.watchPosition).toHaveBeenCalledTimes(1);
  });

  test('arranca el servicio en primer plano de ubicación (notificación persistente)', async () => {
    await start();

    const arg = nf.displayNotification.mock.calls[0][0];
    expect(arg.android.asForegroundService).toBe(true);
    expect(arg.android.foregroundServiceTypes).toContain(8);
  });

  test('sin permiso de ubicación NO rastrea', async () => {
    jest.spyOn(PermissionsAndroid, 'check').mockResolvedValue(false);
    jest
      .spyOn(SupermarketRadarService, 'requestNativePermissions')
      .mockResolvedValue({
        foregroundGranted: false,
        backgroundGranted: false,
      });

    await start();

    expect(geo.watchPosition).not.toHaveBeenCalled();
    expect(SupermarketRadarService.isMonitoring()).toBe(false);
  });

  test('sin permiso solo se pide una vez por sesión (no en cada cambio de la lista)', async () => {
    jest.spyOn(PermissionsAndroid, 'check').mockResolvedValue(false);
    const req = jest
      .spyOn(SupermarketRadarService, 'requestNativePermissions')
      .mockResolvedValue({
        foregroundGranted: false,
        backgroundGranted: false,
      });

    await start(1);
    await start(2);
    await start(3);

    expect(req).toHaveBeenCalledTimes(1);
  });

  test('una posición cerca de un súper con la app abierta muestra el aviso en pantalla', async () => {
    (AppState as any).currentState = 'active';
    const dispatch = jest.fn();
    await start(3, dispatch);

    await geo.watchPosition.mock.calls[0][0](NEAR_SUPERMARKET);

    expect(KitchyAlert.show).toHaveBeenCalled();
    expect(
      nf.displayNotification.mock.calls.filter(
        c => c[0].android?.asForegroundService !== true,
      ),
    ).toHaveLength(0);
  });

  test('en segundo plano el aviso es una notificación del sistema', async () => {
    (AppState as any).currentState = 'background';
    await start(3);
    nf.displayNotification.mockClear();

    await geo.watchPosition.mock.calls[0][0](NEAR_SUPERMARKET);

    expect(KitchyAlert.show).not.toHaveBeenCalled();
    const alert = nf.displayNotification.mock.calls[0][0];
    expect(alert.body).toContain('3 productos');
    expect(alert.data).toEqual({ openTab: 'list' });
  });

  test('lejos de cualquier súper no avisa', async () => {
    await start(3);
    nf.displayNotification.mockClear();

    await geo.watchPosition.mock.calls[0][0](FAR_AWAY);

    expect(KitchyAlert.show).not.toHaveBeenCalled();
    expect(nf.displayNotification).not.toHaveBeenCalled();
  });

  test('el cooldown de 1 h impide un segundo aviso inmediato', async () => {
    (AppState as any).currentState = 'active';
    await start(3);
    const onPosition = geo.watchPosition.mock.calls[0][0];

    await onPosition(NEAR_SUPERMARKET);
    await onPosition(NEAR_SUPERMARKET);

    expect(KitchyAlert.show).toHaveBeenCalledTimes(1);
  });

  test('al vaciar la lista se detiene el watcher y el servicio en primer plano', async () => {
    await start(2);
    await start(0);

    expect(geo.clearWatch).toHaveBeenCalledWith(7);
    expect(nf.stopForegroundService).toHaveBeenCalled();
    expect(SupermarketRadarService.isMonitoring()).toBe(false);
  });

  test('al cerrar sesión se detiene todo', async () => {
    await start(2);
    await SupermarketRadarService.handleLogoutCleanup();

    expect(geo.clearWatch).toHaveBeenCalled();
    expect(nf.stopForegroundService).toHaveBeenCalled();
    expect(SupermarketRadarService.isMonitoring()).toBe(false);
  });

  describe('Comprobar radar ahora (ubicación real, una vez)', () => {
    const giveLocation = (c: any) =>
      (Geolocation as any).getCurrentPosition.mockImplementation((ok: any) =>
        ok({ coords: { ...c.coords, accuracy: 20 } }),
      );

    test('cerca de un súper con productos pendientes: lanza el aviso real', async () => {
      giveLocation(NEAR_SUPERMARKET);
      const r = await SupermarketRadarService.checkNow(jest.fn(), 3);
      expect(r.title).toContain('súper detectado');
      expect(r.canFireTest).toBe(true);
      // solo diagnostica: el aviso real se lanza aparte, con el botón «Probar aviso en 10 s»
      expect(KitchyAlert.show).not.toHaveBeenCalled();
      await SupermarketRadarService.fireTestAlert(r.coords!, 3, jest.fn(), 0);
      expect(KitchyAlert.show).toHaveBeenCalled();
    });

    test('cerca de un súper pero sin pendientes: lo dice y no avisa', async () => {
      giveLocation(NEAR_SUPERMARKET);
      const r = await SupermarketRadarService.checkNow(jest.fn(), 0);
      expect(r.message).toContain('no tiene productos pendientes');
      expect(KitchyAlert.show).not.toHaveBeenCalled();
    });

    test('lejos de todo: ofrece guardar el punto como súper y avisa de que el mapa no respondió', async () => {
      giveLocation(FAR_AWAY);
      const r = await SupermarketRadarService.checkNow(jest.fn(), 3);
      expect(r.canSaveSpot).toBe(true);
      expect(r.message).toContain('mapa en línea no respondió');
    });

    test('con un súper detectado también permite guardar el punto como súper propio', async () => {
      giveLocation(NEAR_SUPERMARKET);
      const r = await SupermarketRadarService.checkNow(jest.fn(), 3);
      expect(r.canFireTest).toBe(true);
      expect(r.canSaveSpot).toBe(true);
    });

    test('sin señal de ubicación: lo explica', async () => {
      (Geolocation as any).getCurrentPosition.mockImplementation(
        (_ok: any, err: any) => err({}),
      );
      const r = await SupermarketRadarService.checkNow(jest.fn(), 3);
      expect(r.title).toBe('Sin señal de ubicación');
    });
  });
});

describe('Toque en la notificación del radar (segundo plano)', () => {
  test('registra el manejador y abre la lista al pulsar', () => {
    const {
      RadarNotifications,
    } = require('../src/services/radarNotifications');
    const nf2 = require('@notifee/react-native').default;
    let handler: any;
    nf2.onBackgroundEvent = jest.fn((h: any) => {
      handler = h;
    });
    const open = jest.fn();
    RadarNotifications.registerBackgroundPress(open);
    expect(nf2.onBackgroundEvent).toHaveBeenCalled();
    handler({
      type: 1,
      detail: { notification: { data: { openTab: 'list' } } },
    });
    handler({
      type: 3,
      detail: { notification: { data: { openTab: 'list' } } },
    });
    expect(open).toHaveBeenCalledTimes(1);
  });
});
