import AsyncStorage from '@react-native-async-storage/async-storage';
import { configureStore } from '@reduxjs/toolkit';
import authReducer, { NO_HOUSE } from '../src/store/authSlice';
import inventoryReducer from '../src/store/inventorySlice';
import shoppingListReducer from '../src/store/shoppingListSlice';
import recipesReducer from '../src/store/recipesSlice';
import hardwareReducer from '../src/store/hardwareSlice';
import houseSocialReducer from '../src/store/houseSocialSlice';
import { ApiService, HouseApiError } from '../src/services/api';
import { bootstrapSessionData } from '../src/services/sessionBootstrap';

const DEMO_HOUSE_ID = 'a0000000-0000-0000-0000-000000000001';
const MY_HOUSE_ID = 'c1111111-1111-1111-1111-111111111111';

const json = (body: any, status = 200) => ({ ok: status >= 200 && status < 300, status, json: async () => body });

/** Simula el backend respondiendo por ruta (más fiable que respuestas encadenadas en orden). */
const routedFetch = (routes: Record<string, any>) =>
  jest.fn().mockImplementation(async (url: string) => {
    const hit = Object.keys(routes).find((r) => String(url).includes(r));
    return hit ? json(routes[hit]) : json({}, 404);
  });

const makeStore = () =>
  configureStore({
    reducer: {
      auth: authReducer,
      inventory: inventoryReducer,
      shoppingList: shoppingListReducer,
      recipes: recipesReducer,
      hardware: hardwareReducer,
      houseSocial: houseSocialReducer,
    },
    middleware: (getDefault) => getDefault({ serializableCheck: false }),
  });

describe('Aislamiento multihogar en el cliente (usuarios nuevos y datos de demostración)', () => {
  const originalFetch = (globalThis as any).fetch;

  beforeEach(async () => {
    await AsyncStorage.clear();
  });
  afterEach(() => {
    (globalThis as any).fetch = originalFetch;
  });

  describe('ApiService.getHouses', () => {
    test('un usuario sin hogares recibe [] y NO los hogares de demostración', async () => {
      (globalThis as any).fetch = jest.fn().mockResolvedValue(json([]));
      expect(await ApiService.getHouses()).toEqual([]);
    });

    test('sin red y sin caché devuelve [] (nunca hogares de demostración)', async () => {
      (globalThis as any).fetch = jest.fn().mockRejectedValue(new Error('Network request failed'));
      expect(await ApiService.getHouses()).toEqual([]);
    });

    test('sin red usa la caché del propio usuario', async () => {
      (globalThis as any).fetch = jest
        .fn()
        .mockResolvedValueOnce(json([{ id: MY_HOUSE_ID, name: 'Mi casa', inviteCode: 'ABC123', memberCount: 1 }]))
        .mockRejectedValueOnce(new Error('Network request failed'));

      await ApiService.getHouses();
      const offline = await ApiService.getHouses();

      expect(offline.map((h) => h.id)).toEqual([MY_HOUSE_ID]);
    });
  });

  describe('ApiService.createHouse / joinHouse: nunca fabrican hogares locales', () => {
    test('createHouse sin servidor lanza HouseApiError y no guarda ningún hogar', async () => {
      (globalThis as any).fetch = jest.fn().mockRejectedValue(new Error('Network request failed'));

      await expect(ApiService.createHouse('Casa X')).rejects.toBeInstanceOf(HouseApiError);
      expect(await AsyncStorage.getItem('@kitchy_houses_cache')).toBeNull();
    });

    test('joinHouse con código inexistente (404) lanza un error claro', async () => {
      (globalThis as any).fetch = jest.fn().mockResolvedValue(json({}, 404));

      await expect(ApiService.joinHouse('ZZZZZZ')).rejects.toMatchObject({
        message: 'No existe ningún hogar con ese código.',
        status: 404,
      });
    });

    test('joinHouse sin servidor NO crea un hogar falso con el código', async () => {
      (globalThis as any).fetch = jest.fn().mockRejectedValue(new Error('Network request failed'));

      await expect(ApiService.joinHouse('UCO2026')).rejects.toBeInstanceOf(HouseApiError);
      expect(await AsyncStorage.getItem('@kitchy_houses_cache')).toBeNull();
    });
  });

  describe('bootstrapSessionData', () => {
    test('usuario sin hogar: vacía los datos de demostración, queda en NO_HOUSE y va a la pestaña Hogares', async () => {
      const store = makeStore();
      // Sanity: el estado inicial trae datos de demostración de otro hogar
      expect(store.getState().inventory.items.length).toBeGreaterThan(0);
      expect(store.getState().auth.activeHouse.id).toBe(DEMO_HOUSE_ID);

      (globalThis as any).fetch = routedFetch({ '/api/houses/list': [] });
      const houses = await bootstrapSessionData(store.dispatch, null);

      const state = store.getState();
      expect(houses).toEqual([]);
      expect(state.auth.availableHouses).toEqual([]);
      expect(state.auth.activeHouse).toEqual(NO_HOUSE);
      expect(state.inventory.items).toEqual([]);
      expect(state.shoppingList.items).toEqual([]);
      expect(state.houseSocial.messages).toEqual([]);
      expect(state.hardware.currentTab).toBe('houses');
    });

    test('usuario con hogar: activa el suyo y carga SU inventario del servidor', async () => {
      const store = makeStore();
      const myItem = {
        id: 'item-1',
        houseId: MY_HOUSE_ID,
        name: 'Arroz',
        quantity: 1,
        unit: 'kg',
        expirationDate: new Date(Date.now() + 5 * 864e5).toISOString(),
        location: 'Despensa',
        price: 1,
        purchaseDate: new Date().toISOString(),
        addedByUserId: 'yo',
        urgencyLevel: 'Green',
        remainingDays: 5,
      };
      const myShoppingItem = {
        id: 'd1111111-1111-1111-1111-111111111111',
        houseId: MY_HOUSE_ID,
        name: 'Leche',
        quantity: 2,
        unit: 'ud',
        isChecked: false,
        source: 'Manual',
        addedByUserId: 'yo',
        createdAt: new Date().toISOString(),
      };
      (globalThis as any).fetch = routedFetch({
        '/api/houses/list': [{ id: MY_HOUSE_ID, name: 'Mi casa', inviteCode: 'ABC123', memberCount: 1 }],
        '/api/inventory': [myItem],
        '/api/shoppinglist': [myShoppingItem],
      });

      const houses = await bootstrapSessionData(store.dispatch, MY_HOUSE_ID);

      const state = store.getState();
      expect(houses).toHaveLength(1);
      expect(state.auth.activeHouse.id).toBe(MY_HOUSE_ID);
      expect(state.auth.availableHouses.map((h) => h.id)).toEqual([MY_HOUSE_ID]);
      expect(state.inventory.items.map((i) => i.name)).toEqual(['Arroz']);
      // Ningún dato del hogar demo
      expect(state.inventory.items.some((i) => i.houseId === DEMO_HOUSE_ID)).toBe(false);
      // La lista de la compra es la compartida del servidor, no la semilla local
      expect(state.shoppingList.items.map((i) => i.name)).toEqual(['Leche']);
    });

    test('hogar preferido que no pertenece al usuario se ignora: se activa el primero real', async () => {
      const store = makeStore();
      (globalThis as any).fetch = routedFetch({
        '/api/houses/list': [{ id: MY_HOUSE_ID, name: 'Mi casa', inviteCode: 'ABC123', memberCount: 1 }],
        '/api/inventory': [],
        '/api/shoppinglist': [],
      });

      await bootstrapSessionData(store.dispatch, DEMO_HOUSE_ID);

      expect(store.getState().auth.activeHouse.id).toBe(MY_HOUSE_ID);
    });
  });

  describe('ApiService.logout', () => {
    test('borra también las cachés de hogares e inventario del usuario', async () => {
      await AsyncStorage.setItem('@kitchy_jwt_token', 'a.b.c');
      await AsyncStorage.setItem('@kitchy_user_info', '{}');
      await AsyncStorage.setItem('@kitchy_houses_cache', '[{"id":"x"}]');
      await AsyncStorage.setItem('@kitchy_inventory_cache', '[{"id":"y"}]');
      await AsyncStorage.setItem('@kitchy_active_house_id', 'x');

      await ApiService.logout();

      for (const key of [
        '@kitchy_jwt_token',
        '@kitchy_user_info',
        '@kitchy_houses_cache',
        '@kitchy_inventory_cache',
        '@kitchy_active_house_id',
      ]) {
        expect(await AsyncStorage.getItem(key)).toBeNull();
      }
    });
  });
});
