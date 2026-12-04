import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { store } from '../store';
import {
  hydrateLastRead,
  mergeHouseMessages,
  setHouseLastRead,
} from '../store/houseSocialSlice';
import { AUTH_TOKEN_KEY, API_BASE_URL } from './api';
import {
  SocialCollaborationService,
  normalizeServerMessage,
} from './socialCollaborationService';

const POLL_INTERVAL_MS = 20000;
/** Un hogar nuevo para este usuario cuenta como no leído lo recibido en las últimas 24 h (p. ej. mientras estuvo fuera). */
const FIRST_SEEN_WINDOW_MS = 24 * 3600 * 1000;
const readKey = (userId: string) => `@kitchy_chat_lastread_${userId}`;

/**
 * Mantiene al día los mensajes de TODOS los hogares del usuario aunque no tenga el chat abierto, para que la campanita
 * del Inicio avise de mensajes nuevos.
 *
 * Por qué: antes solo se descargaban los mensajes (y se abría SignalR) al entrar en la pantalla del chat, así que la
 * campanita nunca se enteraba de nada. SignalR cubre el hogar activo en tiempo real; el sondeo ligero cubre el resto
 * de hogares. Solo sondea con la app en primer plano y se detiene al cerrar sesión.
 */
export class ChatNotificationSync {
  private static timer: ReturnType<typeof setInterval> | null = null;
  private static running = false;
  private static rerun = false;
  private static unsubscribeStore: (() => void) | null = null;
  private static appStateSub: { remove: () => void } | null = null;
  private static hydratedFor: string | null = null;
  private static lastSaved = '';

  static start(): void {
    if (this.timer) return;
    this.timer = setInterval(() => this.syncOnce(), POLL_INTERVAL_MS);
    // Al volver a la app se sincroniza al momento (no esperar al siguiente ciclo)
    this.appStateSub = AppState.addEventListener('change', s => {
      if (s === 'active') this.syncOnce();
    });
    // Guarda las marcas de lectura por usuario: así lo recibido mientras no estabas conectado sigue pendiente
    this.unsubscribeStore = store.subscribe(() => {
      const { auth, houseSocial } = store.getState();
      if (!auth.isAuthenticated || this.hydratedFor !== auth.userId) return;
      const json = JSON.stringify(houseSocial.lastReadTimestamps);
      if (json === this.lastSaved) return;
      this.lastSaved = json;
      AsyncStorage.setItem(readKey(auth.userId), json).catch(() => {});
    });
    this.syncOnce();
  }

  static stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.unsubscribeStore?.();
    this.unsubscribeStore = null;
    this.appStateSub?.remove();
    this.appStateSub = null;
    this.hydratedFor = null;
    this.lastSaved = '';
  }

  /** Carga las marcas de lectura guardadas de este usuario (una vez por sesión). */
  private static async hydrate(userId: string): Promise<void> {
    if (this.hydratedFor === userId) return;
    try {
      const raw = await AsyncStorage.getItem(readKey(userId));
      if (raw) store.dispatch(hydrateLastRead(JSON.parse(raw)));
    } catch {
      // sin datos guardados: se usará la ventana de 24 h
    }
    this.hydratedFor = userId;
  }

  static async syncOnce(): Promise<void> {
    if (AppState.currentState !== 'active') return;
    // Una petición pedida mientras otra sigue en curso (p. ej. al cargarse los hogares tras el login) se repite al acabar
    if (this.running) {
      this.rerun = true;
      return;
    }
    const state = store.getState();
    if (!state.auth.isAuthenticated) return;
    this.running = true;
    try {
      const token = await AsyncStorage.getItem(AUTH_TOKEN_KEY);
      if (!token) return;
      await this.hydrate(state.auth.userId);

      // Tiempo real para el hogar activo (idempotente: no reconecta si ya está conectado)
      const activeId = state.auth.activeHouse?.id;
      if (activeId) SocialCollaborationService.initConnection(activeId);

      for (const house of state.auth.availableHouses) {
        try {
          const res = await fetch(
            `${API_BASE_URL}/api/houses/${house.id}/messages?limit=30`,
            { headers: { Authorization: `Bearer ${token}` } },
          );
          if (!res.ok) continue;
          const messages = ((await res.json()) as any[]).map(
            normalizeServerMessage,
          );
          // Sin cambios desde el último sondeo: no se toca el store (evita redibujar chat y campanita cada 20 s)
          const known = store
            .getState()
            .houseSocial.messages.filter(m => m.houseId === house.id);
          const unchanged =
            known.length === messages.length &&
            messages.every((m, i) => known[i]?.id === m.id) &&
            !!store.getState().houseSocial.lastReadTimestamps[house.id];
          if (unchanged) continue;
          // Primera vez que se ve este hogar con este usuario: solo cuenta lo reciente, no todo el historial
          if (!store.getState().houseSocial.lastReadTimestamps[house.id]) {
            store.dispatch(
              setHouseLastRead({
                houseId: house.id,
                timestamp: new Date(
                  Date.now() - FIRST_SEEN_WINDOW_MS,
                ).toISOString(),
              }),
            );
          }
          store.dispatch(mergeHouseMessages({ houseId: house.id, messages }));
        } catch {
          // sin red: se reintenta en el siguiente ciclo
        }
      }
    } finally {
      this.running = false;
      if (this.rerun) {
        this.rerun = false;
        this.syncOnce();
      }
    }
  }
}
