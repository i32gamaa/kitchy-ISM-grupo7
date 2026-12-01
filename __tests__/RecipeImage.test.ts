import { matchRecipeImage, resolveRecipeImage } from '../src/utils/recipeImage';
import { ImageMatchingService } from '../src/services/imageMatchingService';

const img = (name: string) => ImageMatchingService.matchProductImage(name, '').imageUrl;

describe('imagen de receta según el tipo de plato', () => {
  test('una tortilla con queso es una tortilla (no un queso ni una pizza)', () => {
    expect(matchRecipeImage('Tortilla cremosa con queso')).toBe(img('Tortilla de patatas'));
  });

  test('pasta con tomate y queso es pasta', () => {
    expect(matchRecipeImage('Pasta express con tomate y queso')).toBe(img('Pasta'));
  });

  test.each([
    ['Salmón al horno con limón', 'Salmón'],
    ['Arroz con pollo', 'Arroz'],
    ['Ensalada de la huerta', 'Ensalada'],
    ['Paella de verduras', 'Paella valenciana'],
    ['Merluza a la plancha', 'Merluza'],
  ])('%s', (title, subject) => {
    expect(matchRecipeImage(title)).toBe(img(subject));
  });

  test('sin pista en el título usa el ingrediente principal', () => {
    expect(matchRecipeImage('Plato sorpresa', ['Salmón fresco', 'Limón'])).toBe(img('Salmón'));
  });

  test('las recetas generadas por IA recalculan la foto (la que traían podía no corresponder)', () => {
    const r = {
      title: 'Tortilla cremosa con queso',
      imageUrl: 'https://images.unsplash.com/photo-pizza-equivocada',
      sourceType: 'AI_GENERATED' as const,
      ingredients: [],
    };
    expect(resolveRecipeImage(r)).toBe(img('Tortilla de patatas'));
  });

  test('las creadas a mano también se ajustan al título', () => {
    const r = { title: 'Pasta del domingo', imageUrl: 'https://x/default.jpg', sourceType: 'USER_CREATED' as const, ingredients: [] };
    expect(resolveRecipeImage(r)).toBe(img('Pasta'));
  });

  test('una receta de sistema conserva su foto', () => {
    const r = { title: 'Pollo al curry', imageUrl: 'https://x/mia.jpg', sourceType: 'SYSTEM_PRESET' as const, ingredients: [] };
    expect(resolveRecipeImage(r)).toBe('https://x/mia.jpg');
  });
});
