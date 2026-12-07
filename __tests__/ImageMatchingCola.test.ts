import { ImageMatchingService } from '../src/services/imageMatchingService';

const COLA = ImageMatchingService.matchProductImage('Coca-Cola').imageUrl;
const url = (name: string) => ImageMatchingService.matchProductImage(name, 'Otros Alimentos').imageUrl;

describe('Imagen de refrescos de cola', () => {
  it('Coca-Cola y cola siguen mostrando la lata de cola', () => {
    expect(url('Coca-Cola')).toBe(COLA);
    expect(url('coca cola zero')).toBe(COLA);
    expect(url('Cola')).toBe(COLA);
  });
  it('Cola Cao no se confunde con Coca-Cola', () => {
    expect(url('Cola cao')).not.toBe(COLA);
    expect(url('Colacao')).not.toBe(COLA);
    expect(url('Cola Cao')).toBe(url('chocolate'));
  });
  it('«chocolate» contiene «cola» pero no es una Coca-Cola', () => {
    expect(url('Chocolate')).not.toBe(COLA);
    expect(url('Chocolate negro')).not.toBe(COLA);
  });
});

import { formatPantryQuantity } from '../src/utils/quantityFormatter';

describe('Cantidad de refrescos de cola', () => {
  it('Cola Cao y chocolate se cuentan en unidades, no como un litro', () => {
    expect(formatPantryQuantity(1, 'ud', 'Cola Cao')).toBe('1 ud.');
    expect(formatPantryQuantity(2, 'ud', 'Chocolate')).toBe('2 ud.');
  });
  it('Coca-Cola sigue contándose como bebida', () => {
    expect(formatPantryQuantity(1, 'ud', 'Coca-Cola')).toBe('1L');
  });
});
