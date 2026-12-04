import React from 'react';
import { AppState } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { Provider } from 'react-redux';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { store } from '../src/store';
import { setCredentials } from '../src/store/authSlice';
import {
  markHouseAsRead,
  mergeHouseMessages,
} from '../src/store/houseSocialSlice';
import { ChatNotificationSync } from '../src/services/chatNotificationSync';
import { SocialCollaborationService } from '../src/services/socialCollaborationService';
import { ensureUtc } from '../src/services/socialCollaborationService';
import { AUTH_TOKEN_KEY } from '../src/services/api';
import { useDashboardNotifications } from '../src/screens/dashboard/useDashboardNotifications';

let latest: ReturnType<typeof useDashboardNotifications>;
const Probe = () => {
  latest = useDashboardNotifications();
  return null;
};

const msg = (id: string, houseId: string, senderId: string, createdAt: string, extra: any = {}) => ({
  id,
  houseId,
  senderId,
  senderName: 'Ana',
  messageType: 'TEXT',
  content: 'Hola',
  createdAt,
  ...extra,
});

describe('Campanita: mensajes de los hogares', () => {
  beforeEach(async () => {
    (AsyncStorage.getItem as jest.Mock).mockImplementation(async (k: string) =>
      k === AUTH_TOKEN_KEY ? 'tok' : null,
    );
    (AppState as any).currentState = 'active';
    jest.spyOn(SocialCollaborationService, 'initConnection').mockResolvedValue(true);
  });
  afterEach(() => jest.restoreAllMocks());

  it('el primer sondeo no inunda con el historial y un mensaje nuevo ajeno aparece y desaparece al leerlo', async () => {
    const houses = store.getState().auth.availableHouses;
    const house = houses[0];
    store.dispatch(
      setCredentials({ token: 'tok', userId: 'me', email: 'e', fullName: 'Yo' }),
    );
    const old = msg('m1', house.id, 'other', '2020-01-01T10:00:00Z');
    let payload: any[] = [old];
    const fetchMock = jest.fn(async (url: string) => ({
      ok: true,
      json: async () => (String(url).includes(house.id) ? payload : []),
    }));
    (globalThis as any).fetch = fetchMock;

    let r!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      r = ReactTestRenderer.create(
        <Provider store={store}>
          <Probe />
        </Provider>,
      );
    });

    await act(async () => {
      await ChatNotificationSync.syncOnce();
    });
    expect(latest.compactChatNotifications.filter(n => n.houseId === house.id)).toHaveLength(0);

    // Llega un mensaje nuevo de otra persona (una foto sin texto)
    const fresh = msg('m2', house.id, 'other', new Date(Date.now() + 20).toISOString(), {
      content: '',
      messageType: 'IMAGE',
    });
    payload = [old, fresh];
    await act(async () => {
      await ChatNotificationSync.syncOnce();
    });
    const notif = latest.compactChatNotifications.find(n => n.houseId === house.id);
    expect(notif?.unreadCount).toBe(1);
    expect(notif?.lastMessageText).toContain('Foto');
    expect(latest.totalNotificationsCount).toBeGreaterThan(0);

    // Al verlo (abrir el chat o «marcar como leído») desaparece
    await new Promise<void>(res => setTimeout(() => res(), 60));
    await act(async () => {
      store.dispatch(markHouseAsRead(house.id));
    });
    expect(latest.compactChatNotifications.some(n => n.houseId === house.id)).toBe(false);

    // Mis propios mensajes nunca generan aviso
    await act(async () => {
      store.dispatch(
        mergeHouseMessages({
          houseId: house.id,
          messages: [msg('m3', house.id, 'me', new Date(Date.now() + 500).toISOString())] as any,
        }),
      );
    });
    expect(latest.compactChatNotifications.some(n => n.houseId === house.id)).toBe(false);
    await act(async () => r.unmount());
  });

  it('lo recibido mientras no estabas conectado (últimas 24 h) aparece al entrar con otro usuario', async () => {
    const house = store.getState().auth.availableHouses[1] ?? store.getState().auth.availableHouses[0];
    store.dispatch(setCredentials({ token: 'tok', userId: 'otro', email: 'o', fullName: 'Otro' }));
    const sentWhileAway = msg('w1', house.id, 'luis', new Date(Date.now() - 3600 * 1000).toISOString(), {
      content: 'Compra leche',
    });
    (globalThis as any).fetch = jest.fn(async (url: string) => ({
      ok: true,
      json: async () => (String(url).includes(house.id) ? [sentWhileAway] : []),
    }));
    let r!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      r = ReactTestRenderer.create(
        <Provider store={store}>
          <Probe />
        </Provider>,
      );
    });
    await act(async () => {
      await ChatNotificationSync.syncOnce();
    });
    const n = latest.compactChatNotifications.find(x => x.houseId === house.id);
    expect(n?.lastMessageText).toBe('Compra leche');
    await act(async () => r.unmount());
  });

  it('las fechas del servidor sin sufijo de zona se tratan como UTC (el mensaje recién enviado no parece antiguo)', () => {
    expect(ensureUtc('2026-12-04T12:58:51.2136797')).toBe('2026-12-04T12:58:51.2136797Z');
    expect(ensureUtc('2026-12-04T12:58:51Z')).toBe('2026-12-04T12:58:51Z');
    expect(ensureUtc('2026-12-04T12:58:51+01:00')).toBe('2026-12-04T12:58:51+01:00');
  });

  it('un mensaje con fecha sin zona, enviado tras la última lectura, cuenta como no leído', async () => {
    const house = store.getState().auth.availableHouses[0];
    store.dispatch(setCredentials({ token: 'tok', userId: 'beto', email: 'b', fullName: 'Beto' }));
    store.dispatch(markHouseAsRead(house.id));
    await new Promise<void>(res => setTimeout(() => res(), 30));
    // Igual que responde el servidor: UTC sin "Z"
    const naive = new Date().toISOString().replace('Z', '');
    (globalThis as any).fetch = jest.fn(async (url: string) => ({
      ok: true,
      json: async () => (String(url).includes(house.id) ? [msg('n1', house.id, 'ana', naive, { content: 'Hola Beto' })] : []),
    }));
    let r!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      r = ReactTestRenderer.create(<Provider store={store}><Probe /></Provider>);
    });
    await act(async () => {
      await ChatNotificationSync.syncOnce();
    });
    expect(latest.compactChatNotifications.find(n => n.houseId === house.id)?.lastMessageText).toBe('Hola Beto');
    await act(async () => r.unmount());
  });

  it('mergeHouseMessages solo sustituye el hogar indicado', () => {
    store.dispatch(mergeHouseMessages({ houseId: 'A', messages: [msg('a1', 'A', 'x', '2026-01-01') as any] }));
    store.dispatch(mergeHouseMessages({ houseId: 'B', messages: [msg('b1', 'B', 'x', '2026-01-01') as any] }));
    store.dispatch(mergeHouseMessages({ houseId: 'A', messages: [msg('a2', 'A', 'x', '2026-01-02') as any] }));
    const ids = store.getState().houseSocial.messages.map(m => m.id);
    expect(ids).toContain('b1');
    expect(ids).toContain('a2');
    expect(ids).not.toContain('a1');
  });
});
