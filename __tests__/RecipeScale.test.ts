import { cookingScaleFactor } from '../src/utils/recipeScale';

describe('cookingScaleFactor', () => {
  test('receta para 2 y comen 2 -> factor 1 (antes se descontaba el doble)', () => {
    expect(cookingScaleFactor(2, 2)).toBe(1);
  });
  test('receta para 2 y comen 4 -> 2', () => {
    expect(cookingScaleFactor(4, 2)).toBe(2);
  });
  test('receta para 4 y comen 2 -> 0,5', () => {
    expect(cookingScaleFactor(2, 4)).toBe(0.5);
  });
  test('sin raciones base asume 2, igual que las tarjetas de receta', () => {
    expect(cookingScaleFactor(3, undefined)).toBe(1.5);
    expect(cookingScaleFactor(3, 0)).toBe(1.5);
  });
  test('personas inválidas no producen NaN ni 0', () => {
    expect(cookingScaleFactor(NaN, 2)).toBe(0.5);
    expect(cookingScaleFactor(0, 2)).toBe(0.5);
  });
});
