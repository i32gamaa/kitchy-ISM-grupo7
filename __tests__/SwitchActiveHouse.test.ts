import AsyncStorage from '@react-native-async-storage/async-storage';
import { configureStore } from '@reduxjs/toolkit';
import authReducer from '../src/store/authSlice';
import inventoryReducer, { setInventory } from '../src/store/inventorySlice';
import shoppingListReducer from '../src/store/shoppingListSlice';
import { switchActiveHouse } from '../src/services/sessionBootstrap';

const json = (body: any, status = 200) => ({ ok: status >= 200 && status < 300, status, json: async () => body });

describe('switchActiveHouse', () => {
  const originalFetch = (globalThis as any).fetch;
  afterEach(() => {
    (globalThis as any).fetch = originalFetch;
  });
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  const makeStore = () =>
    configureStore({
      reducer: { auth: authReducer, inventory: inventoryReducer, shoppingList: shoppingListReducer } as any,
      middleware: (g) => g({ serializableCheck: false }),
    });

  test('un hogar VACÍO no deja ver la despensa del hogar anterior', async () => {
    const store = makeStore();
    expect((store.getState() as any).inventory.items.length).toBeGreaterThan(0); // datos del hogar previo
    (globalThis as any).fetch = jest.fn().mockImplementation(async () => json([]));

    await switchActiveHouse(store.dispatch, 'a0000000-0000-0000-0000-000000000002');

    expect((store.getState() as any).auth.activeHouse.id).toBe('a0000000-0000-0000-0000-000000000002');
    expect((store.getState() as any).inventory.items).toEqual([]);
    expect((store.getState() as any).shoppingList.items).toEqual([]);
  });

  test('carga el inventario y la lista del hogar nuevo', async () => {
    const store = makeStore();
    const item = {
      id: 'i1', houseId: 'h2', name: 'Arroz', quantity: 1, unit: 'kg',
      expirationDate: new Date(Date.now() + 5 * 864e5).toISOString(), location: 'Despensa', price: 1,
      purchaseDate: new Date().toISOString(), addedByUserId: 'x', urgencyLevel: 'Green', remainingDays: 5,
    };
    (globalThis as any).fetch = jest.fn().mockImplementation(async (url: string) =>
      String(url).includes('/api/inventory') ? json([item]) : json([])
    );

    await switchActiveHouse(store.dispatch, 'h2');

    expect((store.getState() as any).inventory.items.map((i: any) => i.name)).toEqual(['Arroz']);
  });
});
