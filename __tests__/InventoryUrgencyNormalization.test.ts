import { normalizeInventoryUrgency } from '../src/services/api';
import { InventoryItem } from '../src/types';

const base = { id: '1', name: 'Yogur' } as unknown as InventoryItem;

describe('normalizeInventoryUrgency', () => {
  it.each([
    [2, 'Red'],
    [1, 'Amber'],
    [0, 'Green'],
  ])('traduce el enum numérico %s del backend a %s', (n, expected) => {
    const out = normalizeInventoryUrgency({ ...base, urgencyLevel: n as never });
    expect(out.urgencyLevel).toBe(expected);
  });

  it('respeta valores que ya son texto', () => {
    expect(normalizeInventoryUrgency({ ...base, urgencyLevel: 'Red' }).urgencyLevel).toBe('Red');
  });
});
