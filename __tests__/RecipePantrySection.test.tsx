import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import recipesReducer, { INITIAL_RECIPES } from '../src/store/recipesSlice';
import inventoryReducer, { setInventory } from '../src/store/inventorySlice';
import authReducer from '../src/store/authSlice';
import hardwareReducer from '../src/store/hardwareSlice';
import shoppingListReducer from '../src/store/shoppingListSlice';
import { CookingModeScreen } from '../src/screens/CookingModeScreen';
import { KitchyAlert } from '../src/services/kitchyAlert';

jest.mock('../src/services/recipeService', () => ({
  RecipeService: {
    getRecipes: jest.fn().mockResolvedValue([]),
    createRecipe: jest.fn().mockResolvedValue(null),
    generateOptions: jest.fn().mockResolvedValue([]),
  },
}));
jest.mock('../src/services/kitchyAlert', () => ({ KitchyAlert: { show: jest.fn() } }));
jest.mock('../src/services/api', () => ({
  API_BASE_URL: 'http://localhost:5066',
  ApiService: {
    get: jest.fn().mockResolvedValue(null),
    addShoppingItem: jest.fn().mockImplementation(async (_h: string, item: any) => ({ ...item, id: `srv-${item.name}` })),
  },
}));

const item = (name: string, quantity: number, unit: string) => ({
  id: `inv-${name}`,
  houseId: 'house-1',
  name,
  quantity,
  unit,
  expirationDate: new Date(Date.now() + 10 * 24 * 3600 * 1000).toISOString(),
  location: 'En la nevera',
  price: 1,
  purchaseDate: new Date().toISOString(),
  addedByUserId: 'u',
});

function makeStore() {
  const store = configureStore({
    reducer: {
      recipes: recipesReducer,
      inventory: inventoryReducer,
      auth: authReducer,
      hardware: hardwareReducer,
      shoppingList: shoppingListReducer,
    },
  } as any);
  store.dispatch({
    type: 'auth/setActiveHouse',
    payload: { id: 'house-1', name: 'Casa Test', address: '', role: 'ADMIN', memberCount: 1, isDefault: true, inviteCode: 'X' },
  });
  return store as any;
}

async function render(store: any) {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(
      <Provider store={store}>
        <CookingModeScreen />
      </Provider>,
    );
  });
  return renderer;
}

const cardIds = (r: ReactTestRenderer.ReactTestRenderer) =>
  r.root
    .findAll(n => typeof n.props?.testID === 'string' && n.props.testID.startsWith('recipe-card-clickable-'))
    .map(n => n.props.testID as string)
    .filter((id, i, all) => all.indexOf(id) === i);

describe('Recetas según la despensa y botón «+» de faltantes', () => {
  beforeEach(() => {
    (KitchyAlert.show as jest.Mock).mockClear();
  });

  it('no muestra las recetas de ejemplo de la app', async () => {
    const store = makeStore();
    store.dispatch(setInventory([]));
    const r = await render(store);
    const ids = cardIds(r);
    INITIAL_RECIPES.forEach(seed => {
      expect(ids).not.toContain(`recipe-card-clickable-${seed.id}`);
    });
    expect(ids).toHaveLength(0);
    await ReactTestRenderer.act(async () => r.unmount());
  });

  it('con despensa propone de 3 a 5 recetas', async () => {
    const store = makeStore();
    store.dispatch(
      setInventory([item('Pechuga de pollo', 500, 'g'), item('Huevos', 6, 'ud'), item('Patatas', 1, 'kg'), item('Cebolla', 2, 'ud'), item('Tomate', 3, 'ud')] as any),
    );
    const r = await render(store);
    const ids = cardIds(r);
    expect(ids.length).toBeGreaterThanOrEqual(3);
    expect(ids.length).toBeLessThanOrEqual(5);
    await ReactTestRenderer.act(async () => r.unmount());
  });

  it('pulsar «+» en un ingrediente que falta lo añade a la lista de la compra una sola vez', async () => {
    const store = makeStore();
    store.dispatch(setInventory([item('Patatas', 1, 'kg')] as any));
    const r = await render(store);

    const addButtons = r.root.findAll(
      n => typeof n.props?.testID === 'string' && n.props.testID.startsWith('btn-add-missing-') && typeof n.props.onPress === 'function',
    );
    expect(addButtons.length).toBeGreaterThan(0);
    const btn = addButtons[0];
    const baseline = store.getState().shoppingList.items.length;

    await ReactTestRenderer.act(async () => {
      btn.props.onPress();
    });
    const after = store.getState().shoppingList.items;
    expect(after.length).toBe(baseline + 1);
    const added = after.find((i: any) => i.source === 'RecipeDelta');
    expect(added).toBeDefined();
    expect(added.isChecked).toBe(false);
    expect(KitchyAlert.show).toHaveBeenCalledWith(expect.stringMatching(/Añadido/), expect.any(String));

    // Pulsarlo otra vez no duplica
    await ReactTestRenderer.act(async () => {
      btn.props.onPress();
    });
    expect(store.getState().shoppingList.items.length).toBe(baseline + 1);
    expect(KitchyAlert.show).toHaveBeenLastCalledWith(expect.stringMatching(/Ya está/), expect.any(String));
    await ReactTestRenderer.act(async () => r.unmount());
  });

  it('«Añadir todo» mete todos los faltantes de esa receta', async () => {
    const store = makeStore();
    store.dispatch(setInventory([item('Patatas', 1, 'kg')] as any));
    const r = await render(store);
    const baseline = store.getState().shoppingList.items.length;
    const addAll = r.root.findAll(
      n => typeof n.props?.testID === 'string' && n.props.testID.startsWith('btn-add-all-missing-') && typeof n.props.onPress === 'function',
    );
    expect(addAll.length).toBeGreaterThan(0);
    await ReactTestRenderer.act(async () => {
      addAll[0].props.onPress();
    });
    expect(store.getState().shoppingList.items.length).toBeGreaterThanOrEqual(baseline + 2);
    await ReactTestRenderer.act(async () => r.unmount());
  });
});
