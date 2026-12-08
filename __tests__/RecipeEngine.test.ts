import {
  annotateCatalogRecipe,
  generateForRequest,
  missingIngredientsOf,
  suggestFromPantry,
} from '../src/utils/recipeEngine';
import { RECIPE_CATALOG } from '../src/data/recipeCatalog';
import { nameMatchesAny, toBaseQuantity } from '../src/utils/ingredientMatching';

const p = (name: string, quantity = 1, unit = 'ud', extra: object = {}) => ({ name, quantity, unit, ...extra });

describe('ingredientMatching', () => {
  it('compara por palabras completas: pan no es panceta, leche no es lechuga', () => {
    expect(nameMatchesAny('Panceta ahumada', ['pan'])).toBe(false);
    expect(nameMatchesAny('Lechuga', ['leche'])).toBe(false);
    expect(nameMatchesAny('Pan de molde', ['pan'])).toBe(true);
    expect(nameMatchesAny('Huevos camperos', ['huevo'])).toBe(true);
  });

  it('normaliza unidades a una base común', () => {
    expect(toBaseQuantity(1, 'kg')).toEqual({ value: 1000, family: 'mass' });
    expect(toBaseQuantity(2, '1L')).toEqual({ value: 2000, family: 'volume' });
    expect(toBaseQuantity(3, 'diente').family).toBe('other');
  });
});

describe('recipeEngine · sugerencias desde la despensa', () => {
  it('despensa vacía → ninguna receta (no se inventan platos)', () => {
    expect(suggestFromPantry([])).toEqual([]);
  });

  it('sin pasta ni tomate nunca propone platos de pasta', () => {
    const pantry = [p('Pechuga de pollo', 500, 'g'), p('Huevos', 6), p('Patatas', 1, 'kg'), p('Cebolla', 2)];
    const titles = suggestFromPantry(pantry).map(r => r.title.toLowerCase());
    expect(titles.length).toBeGreaterThanOrEqual(3);
    expect(titles.length).toBeLessThanOrEqual(5);
    titles.forEach(t => {
      expect(t).not.toMatch(/pasta|espagueti|macarron|carbonara/);
    });
  });

  it('marca como faltante lo que no hay y calcula el déficit', () => {
    const cat = RECIPE_CATALOG.find(r => r.key === 'tortilla-patatas')!;
    const a = annotateCatalogRecipe(cat, [p('Patatas', 200, 'g')], 2);
    const missing = missingIngredientsOf(a.recipe);
    expect(missing.length).toBeGreaterThan(0);
    expect(missing.every(m => m.status === 'Faltante')).toBe(true);
    expect(a.recipe.canCookWithCurrentStock).toBe(false);
    // las patatas existen pero no bastan: déficit parcial, no total
    const potato = a.recipe.ingredients.find(i => /patata/i.test(i.name))!;
    expect(potato.status).toBe('Faltante');
    expect(potato.deficitQuantity).toBeGreaterThan(0);
    expect(potato.deficitQuantity).toBeLessThan(potato.quantity);
  });

  it('receta completa se marca cocinable y sin faltantes', () => {
    const cat = RECIPE_CATALOG.find(r => r.key === 'tortilla-patatas')!;
    const big = cat.ingredients.map(i => p(i.match[0], i.quantity * 5, i.unit));
    const a = annotateCatalogRecipe(cat, big, 2);
    expect(a.missing).toEqual([]);
    expect(a.recipe.canCookWithCurrentStock).toBe(true);
  });

  it('prioriza lo que caduca', () => {
    const base = [p('Pechuga de pollo', 500, 'g'), p('Tomate', 4), p('Huevos', 6)];
    const urgent = base.map(x => (x.name === 'Pechuga de pollo' ? { ...x, urgencyLevel: 'Red' } : x));
    const r = suggestFromPantry(urgent)[0];
    expect(r.ingredients.some(i => i.status === 'Prioritario')).toBe(true);
  });
});

describe('recipeEngine · generación por petición', () => {
  it('exige los ingredientes elegidos', () => {
    const res = generateForRequest([p('Pollo', 500, 'g')], { forced: ['Pollo'] });
    expect(res.length).toBeGreaterThanOrEqual(1);
    res.forEach(r => {
      expect(r.ingredients.some(i => /pollo/i.test(i.name))).toBe(true);
      expect(r.sourceType).toBe('AI_GENERATED');
    });
  });

  it('antojo de tacos con taquitos y queso → receta de tacos primera y al menos 3 resultados', () => {
    const res = generateForRequest([], { forced: ['Mini Taquitos Jamon', 'Queso'], craving: 'tacos' });
    expect(res.length).toBeGreaterThanOrEqual(3);
    expect(res[0].title.toLowerCase()).toContain('tacos');
  });

  it('un ingrediente sin receta en el catálogo da platos genéricos con él, no pasta con tomate', () => {
    const res = generateForRequest([], { forced: ['Calabacín'] });
    expect(res.length).toBeGreaterThanOrEqual(1);
    res.forEach(r => {
      expect(r.title.toLowerCase()).not.toMatch(/pasta|espagueti/);
      expect(r.ingredients.some(i => /calabac/i.test(i.name))).toBe(true);
    });
  });

  it('identificadores únicos entre generaciones', () => {
    const a = generateForRequest([], { forced: ['Pollo'] });
    const b = generateForRequest([], { forced: ['Pollo'] });
    const ids = new Set([...a, ...b].map(r => r.id));
    expect(ids.size).toBe(a.length + b.length);
  });

  it('no hay dos recetas con el mismo título', () => {
    const res = generateForRequest([p('Pollo', 500, 'g'), p('Arroz', 500, 'g')], { forced: ['Pollo'] });
    const titles = res.map(r => r.title);
    expect(new Set(titles).size).toBe(titles.length);
  });
});
