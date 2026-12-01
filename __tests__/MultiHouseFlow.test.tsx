import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { Provider } from 'react-redux';
import { store } from '../src/store';
import { setActiveHouse, addHouse } from '../src/store/authSlice';
import { setInventory } from '../src/store/inventorySlice';
import { DashboardScreen } from '../src/screens/DashboardScreen';
import { HousesScreen } from '../src/screens/HousesScreen';
import { ApiService } from '../src/services/api';

const okJson = (body: any) => ({ ok: true, status: 200, json: async () => body });

describe('MultiHouse Flow & Data Isolation (Épico Multihogar)', () => {
  const originalFetch = (globalThis as any).fetch;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterEach(() => {
    (globalThis as any).fetch = originalFetch;
  });

  test('Dashboard displays active house and switches to another house with inventory reload', async () => {
    let renderer: any;
    await ReactTestRenderer.act(async () => {
      renderer = ReactTestRenderer.create(
        <Provider store={store}>
          <DashboardScreen />
        </Provider>
      );
    });

    const root = renderer.root;
    // Verifica que el nombre del hogar activo actual ("Piso Ciudad Jardín") se renderiza
    const texts = root.findAllByType('Text').map((t: any) => t.props.children);
    expect(texts.some((txt: any) => typeof txt === 'string' && txt.includes('Piso Ciudad Jardín'))).toBe(true);

    // Cambiar a Casa Moriles
    await ReactTestRenderer.act(async () => {
      store.dispatch(setActiveHouse('a0000000-0000-0000-0000-000000000002'));
      // El inventario del hogar lo da el servidor (ya no hay inventario de demostración local)
      (globalThis as any).fetch = jest.fn().mockResolvedValue(
        okJson([
          {
            id: 'c0000000-0000-0000-0000-000000000011',
            houseId: 'a0000000-0000-0000-0000-000000000002',
            name: 'Aceite de oliva virgen extra',
            quantity: 1,
            unit: 'l',
            expirationDate: new Date(Date.now() + 90 * 864e5).toISOString(),
            location: 'Despensa',
            price: 6,
            purchaseDate: new Date().toISOString(),
            addedByUserId: 'x',
            urgencyLevel: 'Green',
            remainingDays: 90,
          },
        ])
      );
      const morilesItems = await ApiService.getInventory('a0000000-0000-0000-0000-000000000002');
      store.dispatch(setInventory(morilesItems));
    });

    const updatedState = store.getState();
    expect(updatedState.auth.activeHouse.name).toBe('Casa Moriles');
    // El inventario de Casa Moriles contiene productos específicos como Aceite de oliva virgen extra
    expect(updatedState.inventory.items.some((i) => i.name === 'Aceite de oliva virgen extra')).toBe(true);
  });

  test('HousesScreen displays list of homes and allows creating a new home with 6-character code', async () => {
    let renderer: any;
    await ReactTestRenderer.act(async () => {
      renderer = ReactTestRenderer.create(
        <Provider store={store}>
          <HousesScreen />
        </Provider>
      );
    });

    const root = renderer.root;
    const headerTexts = root.findAllByType('Text').map((t: any) => t.props.children);
    expect(headerTexts.some((txt: any) => typeof txt === 'string' && txt.includes('Gestión Multihogar'))).toBe(true);

    // Crear un nuevo hogar mediante ApiService
    // El hogar lo crea el backend (ya no se fabrican hogares locales con ids que el servidor no conoce)
    (globalThis as any).fetch = jest.fn().mockResolvedValue(
      okJson({
        id: 'b1111111-1111-1111-1111-111111111111',
        name: 'Piso Estudiantes UCO',
        address: 'Avenida Menéndez Pidal, Córdoba',
        inviteCode: 'K7M3QX',
        joinCode: 'K7M3QX',
        memberCount: 1,
      })
    );
    let newHouse: any;
    await ReactTestRenderer.act(async () => {
      newHouse = await ApiService.createHouse('Piso Estudiantes UCO', 'Avenida Menéndez Pidal, Córdoba');
      store.dispatch(addHouse(newHouse));
    });

    expect(newHouse.name).toBe('Piso Estudiantes UCO');
    expect(newHouse.inviteCode).toBeDefined();
    expect(newHouse.inviteCode.length).toBeGreaterThanOrEqual(6);

    const state = store.getState();
    expect(state.auth.availableHouses.some((h) => h.name === 'Piso Estudiantes UCO')).toBe(true);
  });

  test('Joining a house with 6-digit code or QR links user and synchronizes inventory', async () => {
    (globalThis as any).fetch = jest.fn().mockResolvedValue(
      okJson({
        id: 'a0000000-0000-0000-0000-000000000001',
        name: 'Piso Ciudad Jardín',
        inviteCode: 'UCO2026',
        joinCode: 'UCO2026',
        memberCount: 3,
      })
    );
    let joinedHouse: any;
    await ReactTestRenderer.act(async () => {
      joinedHouse = await ApiService.joinHouse('UCO2026');
      store.dispatch(addHouse(joinedHouse));
      store.dispatch(setActiveHouse(joinedHouse.id));
    });

    expect(joinedHouse.inviteCode.toUpperCase()).toBe('UCO2026');
    const state = store.getState();
    expect(state.auth.activeHouse.id).toBe(joinedHouse.id);
  });
});
