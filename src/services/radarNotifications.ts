import { Platform } from 'react-native';

/**
 * Notificaciones locales del radar (Notifee): aviso "estás cerca del súper" con la app en segundo plano y la
 * notificación persistente del servicio en primer plano que permite seguir recibiendo ubicación con la pantalla
 * apagada (Android la exige para el acceso a ubicación en segundo plano).
 *
 * Todo está envuelto en try/catch: si el módulo nativo no está (tests, emulador) el radar sigue funcionando
 * solo en primer plano con KitchyAlert.
 */
const ALERT_CHANNEL_ID = 'kitchy-radar-alerts';
const SERVICE_CHANNEL_ID = 'kitchy-radar-service';
const SERVICE_NOTIFICATION_ID = 'kitchy-radar-service';
const ALERT_NOTIFICATION_ID = 'kitchy-radar-alert';

let foregroundTaskRegistered = false;

function loadNotifee(): { notifee: any; enums: any } | null {
  try {
    const mod = require('@notifee/react-native');
    const notifee = mod?.default ?? mod;
    if (!notifee || typeof notifee.displayNotification !== 'function')
      return null;
    return {
      notifee,
      enums: {
        AndroidImportance: mod.AndroidImportance,
        AndroidForegroundServiceType: mod.AndroidForegroundServiceType,
      },
    };
  } catch {
    return null;
  }
}

async function ensureChannels(notifee: any, enums: any): Promise<void> {
  await notifee.createChannel({
    id: ALERT_CHANNEL_ID,
    name: 'Radar de supermercados',
    importance: enums.AndroidImportance?.HIGH ?? 4,
  });
  await notifee.createChannel({
    id: SERVICE_CHANNEL_ID,
    name: 'Radar activo',
    importance: enums.AndroidImportance?.LOW ?? 2,
  });
}

export const RadarNotifications = {
  /** Aviso local de proximidad (se muestra aunque la app esté en segundo plano). */
  async notifyNearSupermarket(title: string, body: string): Promise<boolean> {
    if (Platform.OS !== 'android') return false;
    const lib = loadNotifee();
    if (!lib) return false;
    try {
      await ensureChannels(lib.notifee, lib.enums);
      await lib.notifee.displayNotification({
        // Id fijo: si por cualquier causa se lanzara otro aviso, SUSTITUYE al anterior en vez de apilarse
        id: ALERT_NOTIFICATION_ID,
        title,
        body,
        data: { openTab: 'list' },
        android: {
          channelId: ALERT_CHANNEL_ID,
          pressAction: { id: 'default', launchActivity: 'default' },
          smallIcon: 'ic_launcher',
        },
      });
      return true;
    } catch {
      return false;
    }
  },

  /** Arranca el servicio en primer plano (notificación persistente) para seguir recibiendo ubicación. */
  async startForegroundService(): Promise<boolean> {
    if (Platform.OS !== 'android') return false;
    const lib = loadNotifee();
    if (!lib) return false;
    try {
      if (!foregroundTaskRegistered) {
        // El "runner" nunca resuelve: el servicio vive hasta stopForegroundService()
        lib.notifee.registerForegroundService(
          () => new Promise<void>(() => {}),
        );
        foregroundTaskRegistered = true;
      }
      await ensureChannels(lib.notifee, lib.enums);
      await lib.notifee.displayNotification({
        id: SERVICE_NOTIFICATION_ID,
        title: 'Radar de supermercados activo',
        body: 'Te avisaré si pasas cerca de un súper con productos pendientes en tu lista.',
        android: {
          channelId: SERVICE_CHANNEL_ID,
          asForegroundService: true,
          ongoing: true,
          foregroundServiceTypes: [
            lib.enums.AndroidForegroundServiceType
              ?.FOREGROUND_SERVICE_TYPE_LOCATION,
          ],
          pressAction: { id: 'default', launchActivity: 'default' },
          smallIcon: 'ic_launcher',
        },
      });
      return true;
    } catch {
      return false;
    }
  },

  async stopForegroundService(): Promise<void> {
    const lib = loadNotifee();
    if (!lib) return;
    try {
      await lib.notifee.stopForegroundService();
      await lib.notifee.cancelNotification(SERVICE_NOTIFICATION_ID);
    } catch {
      // ignorar
    }
  },

  /**
   * Toque en la notificación con la app en SEGUNDO PLANO (no cerrada): notifee entrega ese evento por
   * onBackgroundEvent, no por onForegroundEvent. Se registra una vez al arrancar (index.js).
   */
  registerBackgroundPress(onOpenList: () => void): void {
    const lib = loadNotifee();
    if (!lib || typeof lib.notifee.onBackgroundEvent !== 'function') return;
    try {
      lib.notifee.onBackgroundEvent(async ({ type, detail }: any) => {
        // type 1 = PRESS
        if (type === 1 && detail?.notification?.data?.openTab === 'list')
          onOpenList();
      });
    } catch {
      // sin notifee (tests/emulador)
    }
  },

  /** Qué hacer al tocar una notificación del radar (abrir la lista). Devuelve la función de limpieza. */
  subscribeToPress(onOpenList: () => void): () => void {
    const lib = loadNotifee();
    if (!lib) return () => {};
    try {
      lib.notifee
        .getInitialNotification?.()
        .then((initial: any) => {
          if (initial?.notification?.data?.openTab === 'list') onOpenList();
        })
        .catch(() => {});
      const unsubscribe = lib.notifee.onForegroundEvent?.(
        ({ type, detail }: any) => {
          // type 1 = PRESS
          if (type === 1 && detail?.notification?.data?.openTab === 'list')
            onOpenList();
        },
      );
      return typeof unsubscribe === 'function' ? unsubscribe : () => {};
    } catch {
      return () => {};
    }
  },
};
