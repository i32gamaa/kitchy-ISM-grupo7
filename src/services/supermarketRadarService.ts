import { AppState, PermissionsAndroid, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { KitchyAlert } from './kitchyAlert';
import { RadarNotifications } from './radarNotifications';
import { setCurrentTab } from '../store/hardwareSlice';
import {
  SupermarketPoiService,
  Coordinates,
  SupermarketPOI,
} from './supermarketPoiService';

export const STORAGE_RADAR_ENABLED_KEY = '@kitchy_supermarket_radar_enabled';
export const STORAGE_LAST_RADAR_ALERT_KEY =
  '@kitchy_radar_last_alert_timestamp';

// Cooldown estricto anti-spam: 1 hora obligatoria según directiva de negocio
export const RADAR_COOLDOWN_MS = 60 * 60 * 1000;

export interface RadarEvaluationResult {
  triggered: boolean;
  supermarketName?: string;
  distanceMeters?: number;
  reason?: string;
}

/**
 * SupermarketRadarService: Motor nativo de geofencing y rastreo en segundo plano.
 *
 * Principios Arquitectónicos:
 * 1. Background Location Real: Requiere permiso nativo "Permitir todo el tiempo".
 * 2. POI < 150m: Cruce en tiempo real con OpenStreetMap Overpass y base de datos offline.
 * 3. Condición de Disparo: Solo se notifica si la lista de la compra del hogar activo tiene productos pendientes (> 0).
 * 4. Anti-Spam Estricto: Cooldown de 1 hora persistido en AsyncStorage.
 * 5. Seguridad de Sesión: Vinculado a JWT. Se destruye inmediatamente en Logout.
 * 6. Gestión de Batería: Significant Location Changes + Desconexión total si no hay productos o radar OFF.
 */
export class SupermarketRadarService {
  private static watchId: number | null = null;
  private static permissionPromptedThisSession = false;
  private static foregroundServiceStarted = false;
  private static cachedDispatch: any = null;
  private static isRunning: boolean = false;
  private static cachedPendingCount: number = 0;
  private static cachedActiveHouseId: string | null = null;
  /** Arranque en curso: evita que dos sincronizaciones seguidas creen DOS vigilantes (cada lectura de GPS dispararía el doble). */
  private static startInFlight = false;
  /** Se incrementa en cada parada para que un arranque que estaba esperando permisos no reviva el vigilante después. */
  private static startGeneration = 0;
  /** Cola de evaluaciones: las lecturas de GPS llegan en ráfagas y se procesan de una en una. */
  private static evaluationQueue: Promise<unknown> = Promise.resolve();
  /** Respaldo en memoria por si AsyncStorage falla al guardar la hora del último aviso (sin él no habría cooldown). */
  private static memoryAlertTs: number | null = null;

  /** Módulo de ubicación nativo (@react-native-community/geolocation); null si no está disponible. */
  private static getGeolocation(): any | null {
    try {
      const mod = require('@react-native-community/geolocation');
      const geo = mod?.default ?? mod;
      return geo && typeof geo.watchPosition === 'function' ? geo : null;
    } catch {
      return null;
    }
  }

  /**
   * ¿El radar está activado pero Android no le deja ver la ubicación? Alimenta el aviso de la campanita del Inicio,
   * porque en ese estado el radar parece encendido pero nunca avisaría.
   */
  static async needsLocationAttention(): Promise<boolean> {
    return (await this.isRadarEnabled()) && !(await this.hasFineLocation());
  }

  /** ¿Ya hay permiso de ubicación precisa concedido? (sin mostrar diálogo) */
  private static async hasFineLocation(): Promise<boolean> {
    if (Platform.OS !== 'android') return true;
    try {
      return await PermissionsAndroid.check(
        PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
      );
    } catch {
      return false;
    }
  }

  /**
   * Solicita permisos nativos escalonados en Android:
   * 1. Ubicación precisa (Fine Location).
   * 2. Ubicación todo el tiempo (Background Location, API 29+).
   * 3. Notificaciones push (POST_NOTIFICATIONS, API 33+).
   */
  static async requestNativePermissions(): Promise<{
    foregroundGranted: boolean;
    backgroundGranted: boolean;
  }> {
    if (Platform.OS !== 'android') {
      return { foregroundGranted: true, backgroundGranted: true };
    }

    try {
      // 1. Permiso de ubicación en primer plano (precisa)
      const fineGranted = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
        {
          title: 'Radar de Supermercados Kitchy',
          message:
            'Kitchy necesita acceso a tu ubicación para avisarte cuando pases cerca de un supermercado si tienes productos pendientes en tu lista.',
          buttonPositive: 'Permitir',
          buttonNegative: 'Cancelar',
        },
      );

      const foregroundGranted =
        (fineGranted as string) === PermissionsAndroid.RESULTS?.GRANTED ||
        (fineGranted as string) === 'granted';
      if (!foregroundGranted) {
        return { foregroundGranted: false, backgroundGranted: false };
      }

      // 2. Permiso de notificaciones en Android 13+ (API 33+)
      if (
        Platform.Version >= 33 &&
        (PermissionsAndroid.PERMISSIONS as any).POST_NOTIFICATIONS
      ) {
        try {
          await PermissionsAndroid.request(
            (PermissionsAndroid.PERMISSIONS as any).POST_NOTIFICATIONS,
          );
        } catch {
          // Continuar aunque se deniegue
        }
      }

      // 3. Permiso en segundo plano ("Permitir todo el tiempo", API 29+)
      let backgroundGranted = false;
      const bgPermission =
        PermissionsAndroid.PERMISSIONS?.ACCESS_BACKGROUND_LOCATION ||
        'android.permission.ACCESS_BACKGROUND_LOCATION';

      if (bgPermission) {
        const bgResult = await PermissionsAndroid.request(bgPermission, {
          title: 'Ubicación Todo el Tiempo',
          message:
            'Selecciona "Permitir todo el tiempo" para que el radar te avise automáticamente incluso con la app cerrada y la pantalla apagada.',
          buttonPositive: 'Permitir todo el tiempo',
          buttonNegative: 'Solo con la app abierta',
        });
        backgroundGranted =
          (bgResult as string) === PermissionsAndroid.RESULTS?.GRANTED ||
          (bgResult as string) === 'granted';
      } else {
        backgroundGranted = true;
      }

      return { foregroundGranted: true, backgroundGranted };
    } catch {
      return { foregroundGranted: false, backgroundGranted: false };
    }
  }

  /**
   * Consulta si el Radar de Supermercados está activado en las preferencias del usuario.
   */
  static async isRadarEnabled(): Promise<boolean> {
    try {
      const value = await AsyncStorage.getItem(STORAGE_RADAR_ENABLED_KEY);
      // Por defecto activado (true) a menos que el usuario lo haya desactivado explícitamente
      return value !== 'false';
    } catch {
      return true;
    }
  }

  /**
   * Guarda la preferencia del switch del Radar en AsyncStorage.
   */
  static async setRadarEnabled(enabled: boolean): Promise<void> {
    try {
      await AsyncStorage.setItem(
        STORAGE_RADAR_ENABLED_KEY,
        enabled ? 'true' : 'false',
      );
      if (!enabled) {
        this.stopTracking();
      }
    } catch {
      // Ignorar errores de guardado local
    }
  }

  /**
   * Verifica el estado anti-spam: Si han pasado menos de 60 minutos desde la última alerta,
   * se encuentra en cooldown y NO debe enviar notificación.
   */
  static async isCooldownActive(): Promise<boolean> {
    try {
      const lastAlertTs = await AsyncStorage.getItem(
        STORAGE_LAST_RADAR_ALERT_KEY,
      );
      if (!lastAlertTs) {
        return this.memoryCooldownActive();
      }

      const parsed = parseInt(lastAlertTs, 10);
      // Valor corrupto: antes NaN < X era false y el cooldown quedaba desactivado para siempre
      if (Number.isNaN(parsed)) return this.memoryCooldownActive();
      return Date.now() - parsed < RADAR_COOLDOWN_MS;
    } catch {
      return this.memoryCooldownActive();
    }
  }

  private static memoryCooldownActive(): boolean {
    return (
      this.memoryAlertTs !== null &&
      Date.now() - this.memoryAlertTs < RADAR_COOLDOWN_MS
    );
  }

  /**
   * Guarda el timestamp actual para iniciar el periodo de 1 hora de cooldown anti-spam.
   */
  static async recordAlertTimestamp(): Promise<void> {
    const now = Date.now();
    try {
      await AsyncStorage.setItem(STORAGE_LAST_RADAR_ALERT_KEY, now.toString());
      this.memoryAlertTs = null;
    } catch {
      // Si no se pudo guardar, el cooldown se mantiene al menos mientras la app siga viva
      this.memoryAlertTs = now;
    }
  }

  /**
   * Resetea el cooldown anti-spam (utilizado en testing y simulación forzada).
   */
  static async resetCooldown(): Promise<void> {
    this.memoryAlertTs = null;
    try {
      await AsyncStorage.removeItem(STORAGE_LAST_RADAR_ALERT_KEY);
    } catch {
      // Ignorar
    }
  }

  /**
   * Sincroniza y arranca/detiene el rastreador en segundo plano según el estado de la aplicación.
   * Regla de Batería Cero:
   * - Si el usuario no está autenticado -> DETENER.
   * - Si el radar está desactivado por el usuario -> DETENER.
   * - Si la lista de la compra no tiene productos pendientes -> DETENER.
   */
  static async syncTrackingState(params: {
    isAuthenticated: boolean;
    pendingCount: number;
    activeHouseId?: string | null;
    dispatch: any;
  }): Promise<void> {
    const { isAuthenticated, pendingCount, activeHouseId, dispatch } = params;

    this.cachedPendingCount = pendingCount;
    this.cachedActiveHouseId = activeHouseId || null;
    this.cachedDispatch = dispatch;

    // 1. Verificación de sesión: Jamás rastrear a un usuario no autenticado
    if (!isAuthenticated) {
      this.stopTracking();
      return;
    }

    // 2. Verificación de preferencia del usuario (Switch Radar)
    const enabled = await this.isRadarEnabled();
    if (!enabled) {
      this.stopTracking();
      return;
    }

    // 3. Verificación de productos pendientes: Si la lista está vacía, no hay razón para gastar batería
    if (pendingCount <= 0) {
      this.stopTracking();
      return;
    }

    // Si ya está corriendo (o arrancando), no duplicar el watcher. El cerrojo se toma ANTES de cualquier await:
    // dos sincronizaciones seguidas pasaban las dos la comprobación y creaban dos vigilantes (avisos por duplicado).
    if (this.isRunning || this.startInFlight) {
      return;
    }
    this.startInFlight = true;
    const generation = this.startGeneration;
    try {
      await this.startWatcher(dispatch, generation);
    } finally {
      this.startInFlight = false;
    }
  }

  /** Pide permisos y arranca el vigilante de ubicación (solo con el cerrojo `startInFlight` tomado). */
  private static async startWatcher(
    dispatch: any,
    generation: number,
  ): Promise<void> {
    // 4. Permisos: no se molesta al usuario en cada cambio de la lista. Si ya están concedidos se sigue; si no,
    //    se pide como mucho una vez por sesión (los interruptores del perfil/lista piden explícitamente).
    let hasPermission = await this.hasFineLocation();
    if (!hasPermission && !this.permissionPromptedThisSession) {
      this.permissionPromptedThisSession = true;
      const perms = await this.requestNativePermissions();
      hasPermission = perms.foregroundGranted;
    }
    if (!hasPermission) {
      return;
    }
    // Si mientras esperábamos el permiso se paró el radar (logout, lista vacía, switch off), no se arranca
    if (generation !== this.startGeneration) {
      return;
    }

    // 5. Ubicación real (GPS/red) con filtro de distancia para ahorrar batería
    const geo = this.getGeolocation();
    if (!geo) {
      return; // sin módulo nativo (tests/emulador): el radar solo funciona con la simulación
    }

    this.isRunning = true;
    try {
      geo.setRNConfiguration?.({
        skipPermissionRequests: true,
        authorizationLevel: 'always',
      });
      this.watchId = geo.watchPosition(
        async (position: any) => {
          const coords: Coordinates = {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          };
          // Se lee el estado más reciente (la lista puede haber cambiado desde que arrancó el watcher)
          await this.evaluateLocation(
            coords,
            this.cachedPendingCount,
            this.cachedDispatch ?? dispatch,
          );
        },
        () => {
          // Error transitorio de GPS (sin señal, ajustes): se mantiene el watcher
        },
        {
          enableHighAccuracy: false, // red/GPS equilibrado: suficiente para 150 m y gasta menos
          distanceFilter: 100, // solo tras 100 m de desplazamiento real
          interval: 120000,
          fastestInterval: 60000,
        },
      );
    } catch {
      this.isRunning = false;
      this.watchId = null;
      return;
    }

    // 6. Servicio en primer plano (notificación persistente) para seguir recibiendo ubicación en segundo plano
    if (!this.foregroundServiceStarted) {
      this.foregroundServiceStarted =
        await RadarNotifications.startForegroundService();
    }
  }

  /**
   * Destruye de raíz el servicio de rastreo nativo.
   * Usado en Logout, al desactivar el switch o al vaciar la lista.
   */
  static stopTracking(): void {
    this.startGeneration += 1;
    if (this.watchId !== null) {
      try {
        this.getGeolocation()?.clearWatch?.(this.watchId);
      } catch {
        // ignorar
      }
      this.watchId = null;
    }
    this.isRunning = false;
    if (this.foregroundServiceStarted) {
      this.foregroundServiceStarted = false;
      RadarNotifications.stopForegroundService();
    }
  }

  /**
   * Destruye completamente el servicio y limpia estados temporales al cerrar sesión.
   */
  static async handleLogoutCleanup(): Promise<void> {
    this.stopTracking();
    this.cachedPendingCount = 0;
    this.cachedActiveHouseId = null;
    this.cachedDispatch = null;
    this.permissionPromptedThisSession = false;
  }

  /**
   * Evalúa la ubicación actual con todas las reglas de negocio:
   * 1. Comprueba si hay productos pendientes en la lista.
   * 2. Cruza con la API de Puntos de Interés (radio < 150m).
   * 3. Comprueba el cooldown anti-spam de 1 hora.
   * 4. Dispara la alerta/notificación push interactiva.
   */
  static evaluateLocation(
    coords: Coordinates,
    pendingCount: number,
    dispatch: any,
    options: { bypassCooldown?: boolean } = {},
  ): Promise<RadarEvaluationResult> {
    // Una a una: el GPS entrega lecturas en ráfaga y, en paralelo, todas pasaban la comprobación del cooldown
    // antes de que ninguna anotara la hora del aviso (de ahí las decenas de notificaciones idénticas).
    const run = this.evaluationQueue.then(() =>
      this.evaluateLocationExclusive(coords, pendingCount, dispatch, options),
    );
    this.evaluationQueue = run.catch(() => undefined);
    return run;
  }

  private static async evaluateLocationExclusive(
    coords: Coordinates,
    pendingCount: number,
    dispatch: any,
    options: { bypassCooldown?: boolean } = {},
  ): Promise<RadarEvaluationResult> {
    // 1. Condición de disparo: Solo si hay productos pendientes en la lista de la compra
    if (pendingCount <= 0) {
      return {
        triggered: false,
        reason: 'La lista de la compra no tiene productos pendientes.',
      };
    }

    // 2. Detección de supermercados a < 150 metros
    const nearby = await SupermarketPoiService.findNearbySupermarket(
      coords,
      150,
    );
    if (!nearby) {
      return {
        triggered: false,
        reason: 'Sin supermercados a menos de 150 metros de tu posición.',
      };
    }

    // 3. Sistema Anti-Spam: Cooldown de 1 hora obligatorio
    if (!options.bypassCooldown) {
      const cooldownActive = await this.isCooldownActive();
      if (cooldownActive) {
        // Abortar silenciosamente sin molestar al usuario
        return {
          triggered: false,
          supermarketName: nearby.supermarket.name,
          distanceMeters: nearby.distanceMeters,
          reason:
            'Alerta abortada silenciosamente: Cooldown anti-spam de 1 hora activo.',
        };
      }
    }

    // 4. Registrar timestamp para activar el cooldown de 1 hora
    await this.recordAlertTimestamp();

    const supermarketName = nearby.supermarket.name;
    const distance = nearby.distanceMeters;

    // 5. Aviso: con la app abierta, modal propio; en segundo plano, notificación del sistema
    const title = '¡Estás cerca del súper! (Compra Urgente Pendiente)';
    const body = `Estás al lado de ${supermarketName} (a ${distance} m) y tienes ${pendingCount} productos en tu lista de la compra. ¡Aprovecha para no tener que volver!`;
    if (AppState.currentState !== 'background') {
      KitchyAlert.show(
        title,
        body,
        [
          { text: 'Ignorar', style: 'cancel' },
          {
            text: 'Ver Lista',
            onPress: () => {
              dispatch(setCurrentTab('list'));
            },
          },
        ],
        { badge: 'Radar Kitchy' },
      );
    } else {
      await RadarNotifications.notifyNearSupermarket(title, body);
    }

    return {
      triggered: true,
      supermarketName,
      distanceMeters: distance,
    };
  }

  /**
   * Simula el paso del usuario por un supermercado para pruebas y demostraciones en vivo.
   */
  static async simulateSupermarketProximity(
    dispatch: any,
    pendingCount: number = 3,
    options: { forceTrigger?: boolean } = {},
  ): Promise<{ triggered: boolean; supermarket: string; message: string }> {
    // Coordenadas a 35 metros de Mercadona Gran Vía Parque
    const simulatedCoords: Coordinates = {
      latitude: 37.8823,
      longitude: -4.793,
    };

    if (options.forceTrigger) {
      await this.resetCooldown();
    }

    const result = await this.evaluateLocation(
      simulatedCoords,
      pendingCount,
      dispatch,
      { bypassCooldown: options.forceTrigger },
    );

    if (result.triggered) {
      return {
        triggered: true,
        supermarket: result.supermarketName || 'Mercadona Gran Vía Parque',
        message: `¡Alerta activada con éxito! Detectado ${result.supermarketName} a ${result.distanceMeters} m con ${pendingCount} productos pendientes.`,
      };
    } else {
      return {
        triggered: false,
        supermarket: result.supermarketName || 'Mercadona Gran Vía Parque',
        message: `Radar silencioso: ${result.reason}`,
      };
    }
  }

  /**
   * «Comprobar ahora»: lee la ubicación REAL una sola vez y aplica las reglas del radar sin esperar a moverte 100 m ni
   * al cooldown. Devuelve un texto que explica el resultado (qué súper hay cerca, a cuántos metros, si el mapa en
   * línea respondió), para poder probar el radar en casa y entender por qué no avisa.
   */
  static async checkNow(
    dispatch: any,
    pendingCount: number,
  ): Promise<{
    title: string;
    message: string;
    coords?: Coordinates;
    canSaveSpot: boolean;
    canFireTest: boolean;
  }> {
    if (!(await this.hasFineLocation())) {
      return {
        title: 'Falta el permiso de ubicación',
        message:
          'Concede la ubicación a Kitchy en Ajustes para poder comprobar el radar.',
        canSaveSpot: false,
        canFireTest: false,
      };
    }
    const geo = this.getGeolocation();
    if (!geo || typeof geo.getCurrentPosition !== 'function') {
      return {
        title: 'Ubicación no disponible',
        message: 'Este dispositivo no ofrece el módulo de ubicación.',
        canSaveSpot: false,
        canFireTest: false,
      };
    }

    const position: any = await new Promise(resolve => {
      geo.getCurrentPosition(
        (p: any) => resolve(p),
        () => resolve(null),
        { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
      );
    });
    if (!position) {
      return {
        title: 'Sin señal de ubicación',
        message:
          'No se pudo obtener tu posición. Comprueba que la ubicación del dispositivo está activada.',
        canSaveSpot: false,
        canFireTest: false,
      };
    }

    const coords: Coordinates = {
      latitude: position.coords.latitude,
      longitude: position.coords.longitude,
    };
    const accuracy = Math.round(position.coords.accuracy ?? 0);
    const precision = accuracy > 0 ? ` (precisión ±${accuracy} m)` : '';

    const diag = await SupermarketPoiService.diagnose(coords);
    const mapNote = diag.onlineOk
      ? ''
      : '\nEl mapa en línea no respondió; se usaron solo los supermercados guardados en el móvil.';

    // Se puede marcar este punto como súper salvo que ya lo sea uno propio: así se puede probar el radar en cualquier
    // sitio (p. ej. en clase) aunque el mapa devuelva otro súper cercano distinto del que se quiere usar.
    const canSaveHere = !String(diag.nearest?.id ?? '').startsWith('custom-');
    if (diag.nearest && (diag.nearest.distanceMeters ?? 9999) <= 150) {
      if (pendingCount <= 0) {
        return {
          title: 'Supermercado detectado',
          message: `${diag.nearest.name} está a ${diag.nearest.distanceMeters} m${precision}, pero tu lista de la compra no tiene productos pendientes, así que el radar no avisaría.`,
          coords,
          canSaveSpot: canSaveHere,
          canFireTest: false,
        };
      }
      return {
        title: 'Radar: súper detectado',
        message: `${diag.nearest.name} a ${diag.nearest.distanceMeters} m${precision}, con ${pendingCount} productos pendientes: el radar avisaría ahora mismo.`,
        coords,
        canSaveSpot: canSaveHere,
        canFireTest: true,
      };
    }

    if (diag.nearest) {
      return {
        title: 'Ningún súper a menos de 150 m',
        message: `El más cercano es ${diag.nearest.name}, a ${diag.nearest.distanceMeters} m${precision}.${mapNote}`,
        coords,
        canSaveSpot: true,
        canFireTest: false,
      };
    }
    return {
      title: 'No se encontró ningún súper',
      message: `No hay supermercados conocidos en 500 m${precision}.${mapNote}`,
      coords,
      canSaveSpot: true,
      canFireTest: false,
    };
  }

  /**
   * Lanza el aviso REAL del radar tras unos segundos (saltando el cooldown). El retraso permite poner la app en
   * segundo plano para ver la notificación del sistema, que es lo que ocurre al pasar por un súper con la app cerrada.
   */
  static async fireTestAlert(
    coords: Coordinates,
    pendingCount: number,
    dispatch: any,
    delayMs: number = 10000,
  ): Promise<void> {
    await new Promise<void>(resolve => setTimeout(resolve, delayMs));
    await this.evaluateLocation(coords, pendingCount, dispatch, {
      bypassCooldown: true,
    });
  }

  /**
   * Devuelve si el motor está actualmente en escucha activa.
   */
  static isMonitoring(): boolean {
    return this.isRunning;
  }
}
