import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import {
  ManualEntryModal,
  MANUAL_UNITS,
  buildManualProduct,
  daysUntil,
} from '../src/screens/scanner/ManualEntryModal';
import { DetectedProductsSheet } from '../src/screens/scanner/DetectedProductsSheet';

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

  it('el panel de detectados tiene el botón "+ Añadir"', () => {
    const onAddManual = jest.fn();
    let r!: ReactTestRenderer.ReactTestRenderer;
    act(() => {
      r = ReactTestRenderer.create(
        <DetectedProductsSheet
          products={[
            buildManualProduct({
              name: 'Pan',
              quantity: '1',
              unit: 'ud',
              expiration: new Date(Date.now() + 86400000),
            }),
          ]}
          slide={{ interpolate: () => 0 } as any}
          onClear={jest.fn()}
          onRemove={jest.fn()}
          onSave={jest.fn()}
          onAddManual={onAddManual}
        />,
      );
    });
    act(() => find(r, 'btn-sheet-add-manual').props.onPress());
    expect(onAddManual).toHaveBeenCalled();
  });
});
