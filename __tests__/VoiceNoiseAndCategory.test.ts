import { parsePantryDictation, looksLikeNoise, isKnownFood } from '../src/utils/voiceProductParser';
import { determineCategory } from '../src/utils/inventoryGrouping';
import { categorizeProduct } from '../src/utils/sanitizer';

const noise = (t: string) => looksLikeNoise(t, parsePantryDictation(t));

describe('looksLikeNoise', () => {
  it('rechaza frases sin sentido', () => expect(noise('José Juan')).toBe(true));
  it('acepta alimentos conocidos', () => expect(noise('leche')).toBe(false));
  it('acepta con orden de añadir', () => expect(noise('añade nocilla')).toBe(false));
  it('acepta con cantidad explícita', () => expect(noise('dos kilos de zorrolandia')).toBe(false));
  it('reconoce Cola Cao', () => expect(isKnownFood('Cola Cao')).toBe(true));
});

describe('categorías', () => {
  it('Cola Cao no es bebida', () => {
    expect(determineCategory({ name: 'Cola Cao' })).toBe('Despensa y Conservas');
    expect(categorizeProduct('Cola Cao').category).toBe('Despensa y Conservas');
  });
  it('chocolate no es bebida', () => {
    expect(determineCategory({ name: 'Chocolate' })).not.toBe('Bebidas');
  });
  it('Coca-Cola sigue siendo bebida', () => {
    expect(determineCategory({ name: 'Coca-Cola' })).toBe('Bebidas');
    expect(categorizeProduct('Coca-Cola').category).toBe('Bebidas');
  });
});
