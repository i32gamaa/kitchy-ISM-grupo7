import { reannotateRecipe } from '../src/utils/recipeEngine';
import { isStaple, namesOverlap } from '../src/utils/ingredientMatching';

jest.mock('../src/services/api', () => ({
  API_BASE_URL: 'http://localhost:5066',
  ApiService: { get: jest.fn(), post: jest.fn() },
}));

import { ApiService } from '../src/services/api';
import { RecipeService } from '../src/services/recipeService';

const ing = (name: string, quantity: number, unit: string, status: any = 'Faltante') => ({ name, quantity, unit, status });
const rec = (title: string, ingredients: any[]): any => ({
  id: `srv-${title}`, title, description: '', steps: [], ingredients, servings: 2, totalTimeMinutes: 10,
  difficulty: 'Fácil', caloriesKcal: 300, sourceType: 'AI_GENERATED', source: 'x', canCookWithCurrentStock: false,
  pantryMatchPercentage: 0,
});
const pantry = [
  { name: 'Pollo', quantity: 0.5, unit: 'kg' },
  { name: 'Huevos', quantity: 12, unit: 'ud.' },
];

describe('revisión de recetas devueltas por el servidor', () => {
  it('nombres por palabras y básicos', () => {
    expect(namesOverlap('Pollo', 'Pechuga de pollo')).toBe(true);
    expect(namesOverlap('Panceta', 'Pan')).toBe(false);
    expect(isStaple('Aceite de oliva virgen extra')).toBe(true);
    expect(isStaple('Aceitunas')).toBe(false);
  });

  it('0,5 kg de pollo cubren 200 g y el aceite no es faltante', () => {
    const r = reannotateRecipe(
      rec('Pollo', [ing('Pechuga de pollo', 200, 'g'), ing('Aceite de oliva virgen extra', 15, 'ml'), ing('Tomate', 150, 'g')]),
      pantry,
    );
    expect(r.ingredients.map(i => i.status)).toEqual(['Disponible', 'Disponible', 'Faltante']);
    expect(r.pantryMatchPercentage).toBe(67);
  });

  it('calcula el déficit con unidades distintas', () => {
    const r = reannotateRecipe(rec('x', [ing('Pechuga de pollo', 800, 'g')]), pantry);
    expect(r.ingredients[0].status).toBe('Faltante');
    expect(r.ingredients[0].deficitQuantity).toBe(300);
  });

  it('descarta repetidas y las que ignoran lo elegido (servidor antiguo con pasta fija)', async () => {
    (ApiService.post as jest.Mock).mockResolvedValue([
      rec('Pollo al limón', [ing('Pechuga de pollo', 200, 'g')]),
      rec('Pollo al limón', [ing('Pechuga de pollo', 200, 'g')]),
      rec('Pasta express con tomate y queso', [ing('Pasta', 180, 'g'), ing('Tomate frito', 200, 'g')]),
    ]);
    const out = await RecipeService.generateOptions('h', { forcedIngredients: ['Pollo'], pantryItems: pantry });
    expect(out.map(r => r.title)).toEqual(['Pollo al limón']);
  });

  it('si el servidor solo devuelve platos ajenos, usa el motor local', async () => {
    (ApiService.post as jest.Mock).mockResolvedValue([
      rec('Pasta express con tomate y queso', [ing('Pasta', 180, 'g'), ing('Tomate frito', 200, 'g')]),
    ]);
    const out = await RecipeService.generateOptions('h', { forcedIngredients: ['Pollo'], pantryItems: pantry });
    expect(out.length).toBeGreaterThan(0);
    out.forEach(r => expect(r.title.toLowerCase()).not.toContain('pasta'));
  });

  it('sin elegir nada, descarta platos con menos de la mitad en casa', async () => {
    (ApiService.post as jest.Mock).mockResolvedValue([
      rec('Pasta express con tomate y queso', [ing('Pasta', 180, 'g'), ing('Tomate frito', 200, 'g'), ing('Queso', 70, 'g')]),
      rec('Huevos revueltos', [ing('Huevos', 3, 'ud')]),
    ]);
    const out = await RecipeService.generateOptions('h', { pantryItems: pantry });
    expect(out.map(r => r.title)).toEqual(['Huevos revueltos']);
  });
});
