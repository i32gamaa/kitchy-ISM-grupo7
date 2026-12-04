import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { store } from '../store';
import { markHouseAsRead, mergeHouseMessages } from '../store/houseSocialSlice';
import { AUTH_TOKEN_KEY, API_BASE_URL } from './api';
import {
  SocialCollaborationService,
  normalizeServerMessage,
} from './socialCollaborationService';

const POLL_INTERVAL_MS = 20000;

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

  static start(): void {
    if (this.timer) return;
    this.syncOnce();
    this.timer = setInterval(() => this.syncOnce(), POLL_INTERVAL_MS);
  }

  static stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  static async syncOnce(): Promise<void> {
    if (this.running || AppState.currentState !== 'active') return;
    const state = store.getState();
    if (!state.auth.isAuthenticated) return;
    this.running = true;
    try {
      const token = await AsyncStorage.getItem(AUTH_TOKEN_KEY);
      if (!token) return;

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
          // Primera vez que se ve este hogar: el historial anterior cuenta como ya leído para no inundar la campanita
          if (!store.getState().houseSocial.lastReadTimestamps[house.id]) {
            store.dispatch(markHouseAsRead(house.id));
          }
          store.dispatch(mergeHouseMessages({ houseId: house.id, messages }));
        } catch {
          // sin red: se reintenta en el siguiente ciclo
        }
      }
    } finally {
      this.running = false;
    }
  }
}
