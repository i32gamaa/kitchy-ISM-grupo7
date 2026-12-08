import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import {
  ManualEntryModal,
  MANUAL_UNITS,
  buildManualProduct,
  daysUntil,
} from '../src/screens/scanner/ManualEntryModal';
import { CalendarPickerModal } from '../src/components/CalendarPickerModal';
import { KitchyAlert } from '../src/services/kitchyAlert';
import {
  buildInventoryItems,
  ensureActiveHouse,
} from '../src/screens/scanner/saveDetectedProducts';
import { Provider } from 'react-redux';
import { store } from '../src/store';
import { setInventory } from '../src/store/inventorySlice';
import { FullPantryScreen } from '../src/screens/FullPantryScreen';

const find = (r: ReactTestRenderer.ReactTestRenderer, id: string) =>
  r.root.findAll(
    n => n.props.testID === id && typeof n.props.onPress === 'function',
  )[0] ?? r.root.findAll(n => n.props.testID === id)[0];

describe('Entrada manual del escáner', () => {
  it('ofrece las unidades típicas como opciones táctiles', () => {
    const values = MANUAL_UNITS.map(u => u.value);
    expect(values).toEqual(
      expect.arrayContaining(['ud', 'kg', 'g', 'l', 'ml']),
    );
  });

  it('buildManualProduct crea el producto sin precio y con caducidad', () => {
    const exp = new Date(Date.now() + 3 * 86400000);
    const p = buildManualProduct({
      name: ' Leche ',
      quantity: '2',
      unit: 'l',
      expiration: exp,
    });
    expect(p.name).toBe('Leche');
    expect(p.unitPrice).toBe(0);
    expect(p.totalPrice).toBe(0);
    expect(p.unit).toBe('l');
    expect(
      daysUntil(new Date(p.estimatedExpiration as string)),
    ).toBeGreaterThanOrEqual(2);
  });

  it('"Añadir otro" mantiene el modal abierto y vacía el formulario', () => {
    const onAdd = jest.fn();
    const onClose = jest.fn();
    let r!: ReactTestRenderer.ReactTestRenderer;
    act(() => {
      r = ReactTestRenderer.create(
        <ManualEntryModal visible onClose={onClose} onAdd={onAdd} />,
      );
    });
    act(() => find(r, 'manual-name').props.onChangeText('Arroz'));
    act(() => find(r, 'manual-unit-kg').props.onPress());
    act(() => find(r, 'manual-add-another').props.onPress());
    expect(onAdd).toHaveBeenCalledTimes(1);
    expect(onAdd.mock.calls[0][0].name).toBe('Arroz');
    expect(onAdd.mock.calls[0][0].unit).toBe('kg');
    expect(onClose).not.toHaveBeenCalled();
    expect(find(r, 'manual-name').props.value).toBe('');
    expect(find(r, 'manual-added-banner')).toBeTruthy();
  });

  it('"Añadir" guarda y cierra', () => {
    const onAdd = jest.fn();
    const onClose = jest.fn();
    let r!: ReactTestRenderer.ReactTestRenderer;
    act(() => {
      r = ReactTestRenderer.create(
        <ManualEntryModal visible onClose={onClose} onAdd={onAdd} />,
      );
    });
    act(() => find(r, 'manual-name').props.onChangeText('Pan'));
    act(() => find(r, 'manual-add').props.onPress());
    expect(onAdd).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalled();
  });

  it('la despensa completa tiene el botón + y guarda el alimento en el inventario', async () => {
    store.dispatch(setInventory([]));
    let r!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      r = ReactTestRenderer.create(
        <Provider store={store}>
          <FullPantryScreen />
        </Provider>,
      );
    });
    await act(async () => find(r, 'btn-pantry-add-food').props.onPress());
    await act(async () => find(r, 'manual-name').props.onChangeText('Arroz'));
    await act(async () => find(r, 'manual-unit-kg').props.onPress());
    await act(async () => find(r, 'manual-add').props.onPress());
    const items = store.getState().inventory.items;
    expect(items).toHaveLength(1);
    expect(items[0].name).toBe('Arroz');
    expect(items[0].unit).toBe('kg');
    expect(items[0].price).toBe(0);
    expect(items[0].houseId).toBe(store.getState().auth.activeHouse.id);
  });

  it('el calendario permite saltar a otro año tocando el título', () => {
    const onSelect = jest.fn();
    let r!: ReactTestRenderer.ReactTestRenderer;
    act(() => {
      r = ReactTestRenderer.create(
        <CalendarPickerModal
          visible
          onClose={jest.fn()}
          onSelectDate={onSelect}
        />,
      );
    });
    act(() => find(r, 'calendar-title').props.onPress());
    act(() => find(r, 'calendar-year-2030').props.onPress());
    const texts = r.root
      .findAllByType('Text' as any)
      .map((n: any) => [].concat(n.props.children).join(''));
    expect(texts.some((x: string) => x.includes('2030'))).toBe(true);
    expect(
      r.root.findAll(n => n.props.testID === 'calendar-year-grid'),
    ).toHaveLength(0);
  });

  it('la caducidad elegida manda sobre la estimada por categoría', () => {
    const far = new Date(Date.now() + 1473 * 86400000);
    const [item] = buildInventoryItems(
      [
        buildManualProduct({
          name: 'Pasta',
          quantity: '1',
          unit: 'kg',
          expiration: far,
        }),
      ],
      'h',
      'u',
    );
    expect(item.remainingDays).toBeGreaterThan(1400);
    expect(item.urgencyLevel).toBe('Green');

    const soon = new Date(Date.now() + 20 * 3600 * 1000);
    const [urgent] = buildInventoryItems(
      [
        buildManualProduct({
          name: 'Pasta',
          quantity: '1',
          unit: 'kg',
          expiration: soon,
        }),
      ],
      'h',
      'u',
    );
    expect(urgent.urgencyLevel).toBe('Red');
  });

  it('prueba 14: sin hogar activo pide crear uno y no guarda nada', () => {
    const spy = jest.spyOn(KitchyAlert, 'show').mockImplementation(() => {});
    expect(ensureActiveHouse('')).toBe(false);
    expect(ensureActiveHouse(undefined, 'añadir alimentos')).toBe(false);
    expect(spy).toHaveBeenCalledTimes(2);
    expect(spy.mock.calls[0][0]).toBe('Necesitas un hogar');
    expect(ensureActiveHouse('house-1')).toBe(true);
    expect(spy).toHaveBeenCalledTimes(2);
    spy.mockRestore();
  });

  it('en la despensa sin hogar el alta manual no añade nada al inventario', async () => {
    const spy = jest.spyOn(KitchyAlert, 'show').mockImplementation(() => {});
    const { setHouses } = require('../src/store/authSlice');
    store.dispatch(setInventory([]));
    store.dispatch(setHouses({ houses: [] }));
    let r!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      r = ReactTestRenderer.create(
        <Provider store={store}>
          <FullPantryScreen />
        </Provider>,
      );
    });
    await act(async () => find(r, 'btn-pantry-add-food').props.onPress());
    await act(async () => find(r, 'manual-name').props.onChangeText('Pan'));
    await act(async () => find(r, 'manual-add').props.onPress());
    expect(store.getState().inventory.items).toHaveLength(0);
    expect(spy).toHaveBeenCalledWith('Necesitas un hogar', expect.any(String));
    spy.mockRestore();
  });
});

describe('Alta manual: categoría y validación', () => {
  const mount = (onAdd = jest.fn()) => {
    let r!: ReactTestRenderer.ReactTestRenderer;
    act(() => {
      r = ReactTestRenderer.create(
        <ManualEntryModal visible onClose={jest.fn()} onAdd={onAdd} />,
      );
    });
    return { r, onAdd };
  };
  const present = (r: ReactTestRenderer.ReactTestRenderer, id: string) =>
    r.root.findAll(n => n.props.testID === id).length > 0;

  it('ofrece todas las categorías de la despensa', () => {
    const { r } = mount();
    const { AVAILABLE_CATEGORIES } = require('../src/utils/categories');
    AVAILABLE_CATEGORIES.forEach((c: string) =>
      expect(present(r, `manual-category-${c}`)).toBe(true),
    );
  });

  it('preselecciona la categoría de un alimento conocido y deja elegir otra', () => {
    const onAdd = jest.fn();
    const { r } = mount(onAdd);
    act(() => find(r, 'manual-name').props.onChangeText('Leche'));
    act(() => find(r, 'manual-category-Bebidas').props.onPress());
    act(() => find(r, 'manual-add').props.onPress());
    expect(onAdd.mock.calls[0][0].category).toBe('Bebidas');
  });

  it('un nombre desconocido NO se guarda sin categoría y avisa', () => {
    const alert = jest.spyOn(KitchyAlert, 'show').mockImplementation(() => {});
    const onAdd = jest.fn();
    const { r } = mount(onAdd);
    act(() => find(r, 'manual-name').props.onChangeText('Zorrolandia'));
    act(() => find(r, 'manual-add').props.onPress());
    expect(onAdd).not.toHaveBeenCalled();
    expect(present(r, 'manual-error-category')).toBe(true);
    expect(alert).toHaveBeenCalledWith('Faltan datos', expect.stringContaining('la categoría'));
    // al elegirla, el aviso desaparece y ya se puede añadir
    act(() => find(r, 'manual-category-Otros Alimentos').props.onPress());
    expect(present(r, 'manual-error-category')).toBe(false);
    act(() => find(r, 'manual-add').props.onPress());
    expect(onAdd).toHaveBeenCalledTimes(1);
    alert.mockRestore();
  });

  it('sin nombre no añade y marca el campo', () => {
    const alert = jest.spyOn(KitchyAlert, 'show').mockImplementation(() => {});
    const { r, onAdd } = mount();
    act(() => find(r, 'manual-add').props.onPress());
    expect(onAdd).not.toHaveBeenCalled();
    expect(present(r, 'manual-error-name')).toBe(true);
    expect(present(r, 'manual-error-category')).toBe(true);
    alert.mockRestore();
  });

  it('una cantidad vacía o 0 no se acepta', () => {
    const alert = jest.spyOn(KitchyAlert, 'show').mockImplementation(() => {});
    const { r, onAdd } = mount();
    act(() => find(r, 'manual-name').props.onChangeText('Pan'));
    act(() => find(r, 'manual-quantity').props.onChangeText(''));
    act(() => find(r, 'manual-add').props.onPress());
    expect(onAdd).not.toHaveBeenCalled();
    expect(present(r, 'manual-error-quantity')).toBe(true);
    act(() => find(r, 'manual-quantity').props.onChangeText('0'));
    act(() => find(r, 'manual-add').props.onPress());
    expect(onAdd).not.toHaveBeenCalled();
    alert.mockRestore();
  });

  it('500 g ya no se recorta a 100', () => {
    const p = buildManualProduct({
      name: 'Harina',
      quantity: '500',
      unit: 'g',
      expiration: new Date(Date.now() + 86400000),
    });
    expect(p.quantity).toBe(500);
  });

  it('acepta la coma decimal', () => {
    const p = buildManualProduct({
      name: 'Aceite',
      quantity: '1,5',
      unit: 'l',
      expiration: new Date(Date.now() + 86400000),
    });
    expect(p.quantity).toBe(1.5);
  });
});
