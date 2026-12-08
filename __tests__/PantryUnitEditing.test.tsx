import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { formatPantryQuantity } from '../src/utils/quantityFormatter';
import { ProductDetailSheet } from '../src/components/ProductDetailSheet';
import { InventoryItem } from '../src/types';

const item = (over: Partial<InventoryItem> = {}): InventoryItem => ({
  id: 'i1',
  houseId: 'h1',
  name: 'Pollo',
  quantity: 1,
  unit: 'kg',
  expirationDate: new Date(Date.now() + 7 * 86400000).toISOString(),
  location: 'En la nevera',
  price: 1,
  purchaseDate: new Date().toISOString(),
  addedByUserId: 'u',
  urgencyLevel: 'Green',
  remainingDays: 7,
  category: 'Carnes y Pescados',
  ...over,
} as InventoryItem);

describe('Cantidad con unidad en la despensa', () => {
  it('1 kg se muestra con número, no solo «kg»', () => {
    expect(formatPantryQuantity(1, 'kg', 'Pollo')).toBe('1 kg');
    expect(formatPantryQuantity(1, 'kg', 'Cola Cao')).toBe('1 kg');
    expect(formatPantryQuantity(2, 'kg', 'Pollo')).toBe('2 kg');
    expect(formatPantryQuantity(2.5, 'kg', 'Pollo')).toBe('2,5 kg');
    expect(formatPantryQuantity(1, 'pack', 'Latas')).toBe('1 pack');
    expect(formatPantryQuantity(1.5, 'l', 'Leche')).toBe('1,5 L');
  });

  it('la ficha permite cambiar la unidad', async () => {
    const onUpdateUnit = jest.fn();
    let r: any;
    await ReactTestRenderer.act(async () => {
      r = ReactTestRenderer.create(
        <ProductDetailSheet
          visible
          item={item()}
          onClose={jest.fn()}
          onUpdateQuantity={jest.fn()}
          onUpdateExpiration={jest.fn()}
          onDepleted={jest.fn()}
          onUpdateUnit={onUpdateUnit}
        />,
      );
    });
    const chip = r.root.findAll((n: any) => n.props.accessibilityLabel === 'Unidad g' && n.props.onPress)[0];
    await ReactTestRenderer.act(async () => chip.props.onPress());
    expect(onUpdateUnit).toHaveBeenCalledWith(expect.objectContaining({ id: 'i1' }), 'g');
  });

  it('con kg el botón + sube de 0,5 en 0,5', async () => {
    const onUpdateQuantity = jest.fn();
    let r: any;
    await ReactTestRenderer.act(async () => {
      r = ReactTestRenderer.create(
        <ProductDetailSheet
          visible
          item={item()}
          onClose={jest.fn()}
          onUpdateQuantity={onUpdateQuantity}
          onUpdateExpiration={jest.fn()}
          onDepleted={jest.fn()}
        />,
      );
    });
    const plus = r.root.findAll((n: any) => n.props.onLongPress && n.props.onPress && n.props.style && JSON.stringify(n.props.style).includes('"width":60'))
      .find((n: any) => JSON.stringify(n.findAll((c: any) => c.props.children === '+').length) !== '0');
    await ReactTestRenderer.act(async () => plus.props.onPress());
    expect(onUpdateQuantity).toHaveBeenCalledWith(expect.anything(), 1.5);
  });
});
