import { parseOcrBlocksToProducts } from '../src/utils/receiptOcrParser';
import { formatPantryQuantity } from '../src/utils/quantityFormatter';
import { isFoodProduct } from '../src/utils/sanitizer';

/**
 * Lecturas reales de ML Kit (16-dic-2026) de un ticket con columnas «Descripción | Cantidad | Pvp | Importe» fotografiado
 * en ángulo: los precios quedan ~50 px más abajo que su nombre y el OCR confunde letras («senidesnatada», «8ceite»).
 */
describe('Ticket real fotografiado torcido (formato con columna de cantidad y apóstrofo decimal)', () => {
  const lines = require('./fixtures/realReceiptOcrLines.json');
  const { products } = parseOcrBlocksToProducts({ blocks: [{ lines }] });
  const row = (re: RegExp) => products.find(p => re.test(p.name));
  const shown = (re: RegExp) => {
    const p = row(re)!;
    return formatPantryQuantity(p.quantity, p.unit, p.name);
  };

  it('detecta los 12 alimentos y descarta la gamuza y el limpiador', () => {
    expect(products).toHaveLength(12);
    expect(products.some(p => /gamuza|ganuza|linpiador|limpiador/i.test(p.name))).toBe(false);
  });

  it('cada producto lleva SU precio aunque la foto esté torcida', () => {
    expect(row(/Leche/)!.totalPrice).toBe(4.92);
    expect(row(/Atún/)!.totalPrice).toBe(4.3);
    expect(row(/Fiambre/)!.totalPrice).toBe(1.98);
    expect(row(/Gnocchi/)!.totalPrice).toBe(0.99);
    expect(row(/Rulo/)!.totalPrice).toBe(2.38);
    expect(row(/Salchichas/)!.totalPrice).toBe(1.34);
    expect(row(/Zanahor/)!.totalPrice).toBe(0.85);
  });

  it('cantidades y unidades coherentes con el ticket', () => {
    expect(shown(/Leche/)).toBe('6x1L'); // «6 ud.» al principio de la descripción
    expect(shown(/Atún/)).toBe('2 ud.'); // 2 latas (columna Cantidad)
    expect(shown(/Gnocchi/)).toBe('500 g'); // «500 9» → 500 g
    expect(shown(/Salchichas/)).toBe('495 g'); // 3 × 165 g
    expect(shown(/Rulo/)).toBe('180 g');
  });

  it('categorías razonables', () => {
    expect(row(/Gnocchi/)!.category).toBe('Despensa y Conservas');
    expect(row(/Fiambre/)!.category).toBe('Carne');
    expect(row(/Queso Rallado/)!.category).toBe('Lácteos y Huevos');
  });

  it('no-comida con una letra mal leída se descarta igualmente', () => {
    expect(isFoodProduct('Linpiador gel uc SELEX pino 1 L')).toBe(false);
    expect(isFoodProduct('Ganuza atrapa pol GAMEX 50 ud')).toBe(false);
    expect(isFoodProduct('Queso rallado')).toBe(true);
  });
});
