import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { Provider } from 'react-redux';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { store } from '../src/store';
import { logout, setCredentials, setHouses } from '../src/store/authSlice';
import { setInventory } from '../src/store/inventorySlice';
import { setShoppingList } from '../src/store/shoppingListSlice';
import { setMessages } from '../src/store/houseSocialSlice';
import { setCurrentTab } from '../src/store/hardwareSlice';
import { ApiService } from '../src/services/api';
import { KitchyApiClient } from '../src/services/kitchyApi';
import { KitchyAlert } from '../src/services/kitchyAlert';
import { ShoppingListSync } from '../src/services/shoppingListSync';
import { performLogout } from '../src/services/sessionService';
import { SocialCollaborationService } from '../src/services/socialCollaborationService';
import { VoiceRecognitionService } from '../src/services/voiceRecognitionService';
import { SupermarketRadarService } from '../src/services/supermarketRadarService';
import { HouseSocialScreen } from '../src/screens/HouseSocialScreen';
import { ShoppingItem, HouseMessage } from '../src/types';

const HOUSE_A = 'c1111111-1111-1111-1111-111111111111';
const HOUSE_B = 'c2222222-2222-2222-2222-222222222222';
const SERVER_ID = 'd1111111-1111-1111-1111-111111111111';

const json = (body: any, status = 200) => ({ ok: status >= 200 && status < 300, status, json: async () => body });

const makeItem = (over: Partial<ShoppingItem> = {}): ShoppingItem => ({
  id: 'shop-temp-1',
  houseId: HOUSE_A,
  name: 'Leche',
  quantity: 1,
  unit: 'ud',
  isChecked: false,
  source: 'Manual',
  addedByUserId: 'yo',
  createdAt: new Date().toISOString(),
  ...over,
});

const serverDto = (over: any = {}) => ({
  id: SERVER_ID,
  houseId: HOUSE_A,
  name: 'Leche',
  quantity: 1,
  unit: 'ud',
  isChecked: false,
  source: 'Manual',
  addedByUserId: 'yo',
  createdAt: new Date().toISOString(),
  ...over,
});

const shoppingItems = () => store.getState().shoppingList.items;

describe('Cierre de sesión, lista de la compra sincronizada y aislamiento por hogar', () => {
  const originalFetch = (globalThis as any).fetch;
  let alertSpy: jest.SpyInstance;

  beforeEach(async () => {
    await AsyncStorage.clear();
    alertSpy = jest.spyOn(KitchyAlert, 'show').mockImplementation(() => {});
    store.dispatch(setShoppingList([]));
  });
  afterEach(() => {
    (globalThis as any).fetch = originalFetch;
    jest.restoreAllMocks();
  });

  // ------------------------------------------------------------------ logout
  describe('logout', () => {
    test('el rootReducer devuelve TODOS los slices a su estado inicial', () => {
      store.dispatch(setCredentials({ token: 'a.b.c', userId: 'ana', email: 'ana@x.com', fullName: 'Ana' }));
      store.dispatch(setHouses({ houses: [{ id: HOUSE_A, name: 'Casa Ana', inviteCode: 'AAAAAA', memberCount: 1 }] }));
      store.dispatch(setInventory([]));
      store.dispatch(setShoppingList([makeItem()]));
      store.dispatch(
        setMessages([
          { id: 'm1', houseId: HOUSE_A, senderId: 'ana', senderName: 'Ana', messageType: 'TEXT', content: 'secreto', createdAt: '2026-01-01T00:00:00Z' },
        ])
      );
      store.dispatch(setCurrentTab('social'));

      store.dispatch(logout());

      const state = store.getState();
      expect(state.auth.isAuthenticated).toBe(false);
      expect(state.auth.token).toBeNull();
      expect(state.auth.availableHouses.some((h) => h.id === HOUSE_A)).toBe(false);
      expect(state.shoppingList.items.some((i) => i.id === 'shop-temp-1')).toBe(false);
      expect(state.houseSocial.messages.some((m) => m.content === 'secreto')).toBe(false);
      expect(state.hardware.currentTab).toBe('home');
    });

    test('performLogout limpia radar, SignalR, voz, token y cachés, y siempre despacha logout', async () => {
      const radar = jest.spyOn(SupermarketRadarService, 'handleLogoutCleanup').mockResolvedValue();
      const signalr = jest.spyOn(SocialCollaborationService, 'disconnect').mockResolvedValue();
      const voice = jest.spyOn(VoiceRecognitionService, 'destroy').mockResolvedValue();
      const apiLogout = jest.spyOn(ApiService, 'logout').mockResolvedValue();
      const dispatch = jest.fn();

      await performLogout(dispatch);

      expect(radar).toHaveBeenCalled();
      expect(signalr).toHaveBeenCalled();
      expect(voice).toHaveBeenCalled();
      expect(apiLogout).toHaveBeenCalled();
      expect(dispatch).toHaveBeenCalledWith(logout());
    });

    test('si una limpieza falla, el cierre de sesión se completa igualmente', async () => {
      jest.spyOn(SupermarketRadarService, 'handleLogoutCleanup').mockRejectedValue(new Error('boom'));
      jest.spyOn(SocialCollaborationService, 'disconnect').mockRejectedValue(new Error('boom'));
      jest.spyOn(VoiceRecognitionService, 'destroy').mockRejectedValue(new Error('boom'));
      const apiLogout = jest.spyOn(ApiService, 'logout').mockResolvedValue();
      const dispatch = jest.fn();

      await expect(performLogout(dispatch)).resolves.toBeUndefined();

      expect(apiLogout).toHaveBeenCalled();
      expect(dispatch).toHaveBeenCalledWith(logout());
    });
  });

  // ---------------------------------------------------- lista de la compra
  describe('ShoppingListSync (UI optimista con rollback)', () => {
    test('añadir: aparece al instante y se sustituye por el id confirmado por el servidor', async () => {
      (globalThis as any).fetch = jest.fn().mockResolvedValue(json(serverDto(), 201));
      const promise = ShoppingListSync.add(store.dispatch, HOUSE_A, makeItem());

      expect(shoppingItems().some((i) => i.id === 'shop-temp-1')).toBe(true); // optimista, antes de la respuesta
      await promise;

      expect(shoppingItems().map((i) => i.id)).toEqual([SERVER_ID]);
      const [url, init] = (globalThis as any).fetch.mock.calls[0];
      expect(url).toContain(`/api/shoppinglist?houseId=${HOUSE_A}`);
      expect(init.method).toBe('POST');
    });

    test('añadir sin servidor: se revierte y se avisa', async () => {
      (globalThis as any).fetch = jest.fn().mockRejectedValue(new Error('Network request failed'));

      await ShoppingListSync.add(store.dispatch, HOUSE_A, makeItem());

      expect(shoppingItems()).toEqual([]);
      expect(alertSpy).toHaveBeenCalled();
    });

    test('marcar: si el servidor falla se revierte el estado', async () => {
      store.dispatch(setShoppingList([makeItem({ id: SERVER_ID })]));
      (globalThis as any).fetch = jest.fn().mockResolvedValue(json({}, 500));

      await ShoppingListSync.toggle(store.dispatch, HOUSE_A, makeItem({ id: SERVER_ID }));

      expect(shoppingItems()[0].isChecked).toBe(false);
      expect(alertSpy).toHaveBeenCalled();
    });

    test('marcar con éxito envía PUT con el nuevo estado y lo conserva', async () => {
      store.dispatch(setShoppingList([makeItem({ id: SERVER_ID })]));
      (globalThis as any).fetch = jest.fn().mockResolvedValue(json(serverDto({ isChecked: true })));

      await ShoppingListSync.toggle(store.dispatch, HOUSE_A, makeItem({ id: SERVER_ID }));

      expect(shoppingItems()[0].isChecked).toBe(true);
      const [url, init] = (globalThis as any).fetch.mock.calls[0];
      expect(url).toContain(`/api/shoppinglist/${SERVER_ID}?houseId=${HOUSE_A}`);
      expect(init.method).toBe('PUT');
      expect(JSON.parse(init.body)).toEqual({ isChecked: true });
    });

    test('un ítem aún con id temporal no genera llamadas al servidor al marcarlo', async () => {
      store.dispatch(setShoppingList([makeItem()]));
      (globalThis as any).fetch = jest.fn();

      await ShoppingListSync.toggle(store.dispatch, HOUSE_A, makeItem());

      expect((globalThis as any).fetch).not.toHaveBeenCalled();
    });

    test('eliminar: si el servidor falla, el ítem vuelve a la lista', async () => {
      store.dispatch(setShoppingList([makeItem({ id: SERVER_ID })]));
      (globalThis as any).fetch = jest.fn().mockRejectedValue(new Error('Network request failed'));

      await ShoppingListSync.remove(store.dispatch, HOUSE_A, makeItem({ id: SERVER_ID }));

      expect(shoppingItems().map((i) => i.id)).toEqual([SERVER_ID]);
    });

    test('limpiar listos: si falla, se restauran los ítems marcados', async () => {
      const checked = makeItem({ id: SERVER_ID, isChecked: true });
      store.dispatch(setShoppingList([checked]));
      (globalThis as any).fetch = jest.fn().mockResolvedValue(json({}, 500));

      await ShoppingListSync.clearChecked(store.dispatch, HOUSE_A, [checked]);

      expect(shoppingItems().map((i) => i.id)).toEqual([SERVER_ID]);
    });

    test('load sustituye la lista local por la del servidor y, sin red, conserva la actual', async () => {
      store.dispatch(setShoppingList([makeItem({ id: 'vieja', name: 'Vieja' })]));
      (globalThis as any).fetch = jest.fn().mockResolvedValue(json([serverDto({ name: 'Del servidor' })]));
      await ShoppingListSync.load(store.dispatch, HOUSE_A);
      expect(shoppingItems().map((i) => i.name)).toEqual(['Del servidor']);

      (globalThis as any).fetch = jest.fn().mockRejectedValue(new Error('Network request failed'));
      await ShoppingListSync.load(store.dispatch, HOUSE_A);
      expect(shoppingItems().map((i) => i.name)).toEqual(['Del servidor']);
    });
  });

  // ------------------------------------------------------ cliente HTTP único
  describe('KitchyApiClient', () => {
    test('envía el JWT guardado y usa la misma URL base que ApiService (puerto 5066)', async () => {
      await AsyncStorage.setItem('@kitchy_jwt_token', 'token.real.jwt');
      (globalThis as any).fetch = jest.fn().mockResolvedValue({ ok: true, status: 200, json: async () => [] });

      await KitchyApiClient.updateInventoryItem(HOUSE_A, SERVER_ID, { quantity: 2 });

      const [url, init] = (globalThis as any).fetch.mock.calls[0];
      expect(url).toContain(':5066/api/inventory/update');
      expect(url).not.toContain(':5000');
      expect(init.headers.Authorization).toBe('Bearer token.real.jwt');
    });

    test('sin sesión no inventa credenciales', async () => {
      (globalThis as any).fetch = jest.fn().mockResolvedValue({ ok: true, status: 200, json: async () => [] });

      await KitchyApiClient.deleteInventoryItem(HOUSE_A, SERVER_ID);

      const [, init] = (globalThis as any).fetch.mock.calls[0];
      expect(init.headers.Authorization).toBeUndefined();
    });
  });

  // ------------------------------------------------------- chat por hogar
  describe('chat del hogar', () => {
    const msg = (over: Partial<HouseMessage>): HouseMessage => ({
      id: 'm',
      houseId: HOUSE_A,
      senderId: 'ana',
      senderName: 'Ana',
      messageType: 'TEXT',
      content: 'hola',
      createdAt: '2026-01-01T00:00:00Z',
      status: 'sent',
      ...over,
    });

    test('fetchMessages despacha el historial del hogar y descarta los mensajes de otros hogares', async () => {
      store.dispatch(setMessages([msg({ id: 'otra', houseId: HOUSE_B, content: 'de otra casa' })]));
      (globalThis as any).fetch = jest
        .fn()
        .mockResolvedValue(json([msg({ id: 's1', content: 'historial 1' }), msg({ id: 's2', content: 'historial 2' })]));

      await SocialCollaborationService.fetchMessages(HOUSE_A);

      const contents = store.getState().houseSocial.messages.map((m) => m.content);
      expect(contents).toEqual(['historial 1', 'historial 2']);
    });

    test('fetchMessages conserva los mensajes optimistas pendientes del mismo hogar', async () => {
      store.dispatch(setMessages([msg({ id: 'temp-1', content: 'enviando…', status: 'sending' })]));
      (globalThis as any).fetch = jest.fn().mockResolvedValue(json([msg({ id: 's1', content: 'historial' })]));

      await SocialCollaborationService.fetchMessages(HOUSE_A);

      expect(store.getState().houseSocial.messages.map((m) => m.content)).toEqual(['historial', 'enviando…']);
    });

    test('la pantalla solo pinta los mensajes del hogar activo', async () => {
      store.dispatch(setHouses({ houses: [{ id: HOUSE_A, name: 'Casa A', inviteCode: 'AAAAAA', memberCount: 1 }], preferredHouseId: HOUSE_A }));
      store.dispatch(
        setMessages([
          msg({ id: 'a1', houseId: HOUSE_A, content: 'Mensaje de mi casa' }),
          msg({ id: 'b1', houseId: HOUSE_B, content: 'Mensaje de otra casa' }),
        ])
      );
      (globalThis as any).fetch = jest.fn().mockRejectedValue(new Error('Network request failed'));

      let renderer: any;
      await ReactTestRenderer.act(async () => {
        renderer = ReactTestRenderer.create(
          <Provider store={store}>
            <HouseSocialScreen />
          </Provider>
        );
      });

      const texts = renderer.root.findAllByType('Text').map((t: any) => String(t.props.children));
      expect(texts.some((t: string) => t.includes('Mensaje de mi casa'))).toBe(true);
      expect(texts.some((t: string) => t.includes('Mensaje de otra casa'))).toBe(false);
    });
  });
});
