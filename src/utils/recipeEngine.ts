import { Recipe, RecipeIngredient, RecipeStep } from '../types';
import { CatalogIngredient, CatalogRecipe, RECIPE_CATALOG } from '../data/recipeCatalog';
import { isStaple, nameMatchesAny, namesOverlap, normalizeText, toBaseQuantity } from './ingredientMatching';
import { categorizeProduct } from './sanitizer';

/** Lo mínimo que se necesita de un alimento de la despensa. */
export interface PantryLike {
  name: string;
  quantity?: number;
  unit?: string;
  urgencyLevel?: string;
  remainingDays?: number;
}

export interface AnnotatedRecipe {
  recipe: Recipe;
  /** Ingredientes de los que hay algo en la despensa. */
  matched: number;
  total: number;
  /** Ingredientes que faltan (o de los que no hay bastante). */
  missing: RecipeIngredient[];
  urgentCount: number;
}

const isUrgentItem = (p: PantryLike) =>
  p.urgencyLevel === 'Red' ||
  p.urgencyLevel === 'Amber' ||
  (typeof p.remainingDays === 'number' && p.remainingDays <= 2);

/** Cantidad disponible en la despensa de un ingrediente, y si hay que fiarse de la comparación. */
function availability(
  ing: CatalogIngredient,
  required: number,
  pantry: PantryLike[],
): { found: boolean; available: number; deficit: number; urgent: boolean } {
  return availabilityFor(pantry.filter(p => nameMatchesAny(p.name, ing.match)), required, ing.unit);
}

function availabilityFor(
  matches: PantryLike[],
  required: number,
  unit: string,
): { found: boolean; available: number; deficit: number; urgent: boolean } {
  if (matches.length === 0) {
    return { found: false, available: 0, deficit: required, urgent: false };
  }
  const needed = toBaseQuantity(required, unit);
  let comparable = 0;
  let hasComparable = false;
  for (const p of matches) {
    const have = toBaseQuantity(p.quantity ?? 1, p.unit);
    if (have.family === needed.family && needed.family !== 'other') {
      comparable += have.value;
      hasComparable = true;
    }
  }
  const urgent = matches.some(isUrgentItem);
  // Sin unidades comparables («2 ud» de leche frente a 150 ml) se da por suficiente: mejor no inventar faltantes
  if (!hasComparable) {
    return { found: true, available: required, deficit: 0, urgent };
  }
  const deficitBase = Math.max(0, needed.value - comparable);
  // Se devuelve en la unidad de la RECETA (no en gramos/ml): si pide 0,5 kg y faltan 300 g, el déficit es 0,3 kg
  const perUnit = required > 0 ? needed.value / required : 1;
  return {
    found: true,
    available: Math.min(comparable, needed.value) / perUnit,
    deficit: deficitBase / perUnit,
    urgent,
  };
}

/** Cruza una receta del catálogo con la despensa y la devuelve lista para mostrar. */
export function annotateCatalogRecipe(
  cat: CatalogRecipe,
  pantry: PantryLike[],
  servings = 2,
): AnnotatedRecipe {
  const scale = servings / 2;
  let matched = 0;
  let urgentCount = 0;
  const missing: RecipeIngredient[] = [];

  const ingredients: RecipeIngredient[] = cat.ingredients.map(ing => {
    const scaled = ing.quantity * scale;
    // Dientes, unidades, latas…: no se compra «1,5 dientes»; solo gramos y mililitros admiten decimales
    const family = toBaseQuantity(1, ing.unit).family;
    const quantity =
      family === 'mass' || family === 'volume'
        ? Math.round(scaled * 100) / 100
        : Math.max(1, Math.ceil(scaled - 1e-9));
    const a = availability(ing, quantity, pantry);
    if (a.found) matched += 1;
    if (a.found && a.urgent) urgentCount += 1;

    const enough = a.found && a.deficit <= 0;
    const status: RecipeIngredient['status'] = !enough
      ? 'Faltante'
      : a.urgent
        ? 'Prioritario'
        : 'Disponible';
    const out: RecipeIngredient = {
      name: ing.name,
      quantity,
      unit: ing.unit,
      status,
      availableQuantity: a.available,
      deficitQuantity: Math.round(a.deficit * 100) / 100,
      isExpiringSoon: a.found && a.urgent,
    };
    if (!enough) missing.push(out);
    return out;
  });

  const total = ingredients.length;
  const fullyAvailable = missing.length === 0;
  const recipe: Recipe = {
    id: `pantry-${cat.key}`,
    title: cat.title,
    subtitle: fullyAvailable
      ? `${servings} personas · Con lo que tienes en casa`
      : `${servings} personas · Te ${missing.length === 1 ? 'falta 1 ingrediente' : `faltan ${missing.length} ingredientes`}`,
    description: cat.description,
    steps: cat.steps,
    ingredients,
    servings,
    totalTimeMinutes: cat.totalTimeMinutes,
    prepTimeMinutes: cat.totalTimeMinutes,
    difficulty: cat.difficulty,
    caloriesKcal: cat.caloriesKcal,
    pantryMatchPercentage: Math.round(((total - missing.length) / total) * 100),
    sourceType: 'SYSTEM_PRESET',
    source: 'KitchyPantry',
    canCookWithCurrentStock: fullyAvailable,
  };
  return { recipe, matched, total, missing, urgentCount };
}

/**
 * Recalcula qué falta de una receta (p. ej. la que devuelve el servidor) con la despensa REAL del hogar: compara
 * por palabras y por unidades (0,5 kg de pollo cubren 200 g) y no marca como faltantes sal, aceite y similares.
 */
export function reannotateRecipe(recipe: Recipe, pantry: PantryLike[]): Recipe {
  const ingredients = (recipe.ingredients || []).map(ing => {
    if (isStaple(ing.name)) {
      return { ...ing, status: 'Disponible' as const, deficitQuantity: 0, isExpiringSoon: false };
    }
    const a = availabilityFor(pantry.filter(p => namesOverlap(p.name, ing.name)), ing.quantity, ing.unit);
    const enough = a.found && a.deficit <= 0;
    return {
      ...ing,
      status: !enough ? ('Faltante' as const) : a.urgent ? ('Prioritario' as const) : ('Disponible' as const),
      availableQuantity: a.available,
      deficitQuantity: Math.round(a.deficit * 100) / 100,
      isExpiringSoon: a.found && a.urgent,
    };
  });
  const total = ingredients.length;
  const missing = ingredients.filter(i => i.status === 'Faltante').length;
  return {
    ...recipe,
    ingredients,
    pantryMatchPercentage: total ? Math.round(((total - missing) / total) * 100) : 100,
    canCookWithCurrentStock: missing === 0,
  };
}

/** Ingredientes de una receta que no hay (o no bastan) en la despensa. */
export function missingIngredientsOf(recipe: Recipe): RecipeIngredient[] {
  return (recipe.ingredients || []).filter(i => i.status === 'Faltante');
}

/**
 * Propone de `min` a `max` recetas con lo que hay en la despensa: primero las que se pueden hacer (o casi),
 * priorizando las que gastan alimentos a punto de caducar. Si falta algo se indica en la receta, para poder
 * añadirlo a la lista de la compra.
 */
export function suggestFromPantry(
  pantry: PantryLike[],
  opts: { servings?: number; min?: number; max?: number } = {},
): Recipe[] {
  const { servings = 2, min = 3, max = 5 } = opts;
  const usable = (pantry || []).filter(p => normalizeText(p.name));
  if (usable.length === 0) return [];

  const scored = RECIPE_CATALOG.map((cat, order) => {
    const a = annotateCatalogRecipe(cat, usable, servings);
    const coverage = a.total ? a.matched / a.total : 0;
    const score =
      coverage * 100 +
      a.urgentCount * 15 +
      (a.missing.length === 0 ? 10 : 0) -
      a.missing.length * 3;
    return { a, coverage, score, order };
  }).filter(x => x.a.matched >= 1);

  scored.sort((x, y) => y.score - x.score || x.order - y.order);

  const strong = scored.filter(x => x.coverage >= 0.5);
  const picked = strong.slice(0, max);
  // Si hay pocas «buenas», se completa con las siguientes mejores hasta llegar al mínimo
  for (const x of scored) {
    if (picked.length >= min) break;
    if (!picked.includes(x)) picked.push(x);
  }
  return picked.slice(0, max).map(x => x.a.recipe);
}

const CRAVING_STOPWORDS = new Set([
  'con', 'para', 'los', 'las', 'una', 'uno', 'unos', 'del', 'que', 'algo', 'quiero', 'receta', 'recetas',
  'hacer', 'comer', 'cenar', 'tengo', 'gana', 'ganas', 'muy', 'mas', 'por', 'sin',
]);

function cravingWords(craving?: string): string[] {
  return normalizeText(craving ?? '')
    .split(' ')
    .filter(w => w.length >= 3 && !CRAVING_STOPWORDS.has(w));
}

/** Cuántas palabras del antojo describen esta receta (por sus etiquetas o su título). */
function cravingScore(cat: CatalogRecipe, words: string[]): number {
  if (words.length === 0) return 0;
  const titleText = normalizeText(cat.title);
  return words.filter(
    w => cat.tags.some(t => nameMatchesAny(w, [t])) || nameMatchesAny(titleText, [w]),
  ).length;
}

/** Cuántos de los ingredientes elegidos por el usuario aparecen en la receta. */
function forcedMatches(cat: CatalogRecipe, forced: string[]): number {
  return forced.filter(f => cat.ingredients.some(i => nameMatchesAny(f, i.match))).length;
}

/** Plato genérico con los ingredientes elegidos, cuando ninguna receta del catálogo los usa. */
function genericRecipes(forced: string[], servings: number): Recipe[] {
  const cookable = forced.filter(f => {
    const c = categorizeProduct(f).category;
    return c !== 'Bebidas' && c !== 'Limpieza y Hogar';
  });
  if (cookable.length === 0) return [];
  const names = cookable.slice(0, 3);
  const list =
    names.length === 1
      ? names[0]
      : `${names.slice(0, -1).join(', ')} y ${names[names.length - 1]}`;
  const ingredients: RecipeIngredient[] = names.map(n => ({
    name: n,
    quantity: 200,
    unit: 'g',
    status: 'Disponible' as const,
  }));
  const mk = (
    key: string,
    title: string,
    description: string,
    minutes: number,
    steps: RecipeStep[],
  ): Recipe => ({
    id: `generic-${key}`,
    title,
    subtitle: `${servings} personas · Con lo que has elegido`,
    description,
    steps,
    ingredients,
    servings,
    totalTimeMinutes: minutes,
    prepTimeMinutes: minutes,
    difficulty: 'Fácil',
    caloriesKcal: 400,
    pantryMatchPercentage: 100,
    sourceType: 'AI_GENERATED',
    source: 'KitchyLocal',
    canCookWithCurrentStock: true,
  });
  return [
    mk('salteado', `Salteado de ${list}`, `Salteado rápido con ${list}: todo en una sartén y en pocos minutos.`, 15, [
      { step: 1, title: 'Preparar', text: `Lava y corta en trozos pequeños: ${list}.`, timeSeconds: 240 },
      { step: 2, title: 'Saltear', text: 'Calienta una sartén con un chorrito de aceite y saltea primero lo que tarde más en hacerse.', timeSeconds: 360, tip: 'Fuego fuerte y sin amontonar para que se dore.' },
      { step: 3, title: 'Terminar', text: 'Añade el resto, sazona con sal y pimienta y cocina hasta que todo esté tierno.', timeSeconds: 240 },
    ]),
    mk('plancha', `${names[0]} a la plancha con guarnición de ${names.slice(1).join(' y ') || 'tu elección'}`, `Plancha sencilla de ${names[0]} acompañada del resto de ingredientes elegidos.`, 20, [
      { step: 1, title: 'Preparar', text: `Seca y sazona ${names[0]}.`, timeSeconds: 120 },
      { step: 2, title: 'Plancha', text: `Cocina ${names[0]} en la plancha bien caliente hasta que esté hecho.`, timeSeconds: 480 },
      { step: 3, title: 'Guarnición', text: 'Saltea o cuece el resto de ingredientes y sírvelos junto al plato principal.', timeSeconds: 420 },
    ]),
  ];
}

let idCounter = 0;
const uniqueId = (prefix: string) =>
  `${prefix}-${Date.now()}-${(idCounter += 1)}-${Math.random().toString(36).slice(2, 6)}`;

/**
 * Recetas pedidas explícitamente (ingredientes elegidos + antojo): SOLO se proponen platos que usen lo que el
 * usuario ha elegido y que respondan a lo que pide. Lo que falte en la despensa se marca como faltante.
 * Es el respaldo cuando la IA no responde: antes se devolvía siempre el mismo puñado de platos.
 */
export function generateForRequest(
  pantry: PantryLike[],
  opts: { forced?: string[]; craving?: string; servings?: number; max?: number } = {},
): Recipe[] {
  const { servings = 2, max = 4 } = opts;
  const forced = (opts.forced ?? []).map(f => f.trim()).filter(Boolean);
  const words = cravingWords(opts.craving);

  // Lo elegido por el usuario se da por disponible aunque la despensa que nos llegue esté vacía
  const base = (pantry || []).filter(p => normalizeText(p.name));
  const effective: PantryLike[] = [
    ...base,
    ...forced
      .filter(f => !base.some(p => nameMatchesAny(p.name, [normalizeText(f)])))
      .map(f => ({ name: f, quantity: 9999, unit: '' })),
  ];

  if (forced.length === 0 && words.length === 0) {
    return suggestFromPantry(base, { servings, min: 3, max }).map(r => ({
      ...r,
      id: uniqueId('recipe-ai'),
      sourceType: 'AI_GENERATED' as const,
      source: 'KitchyLocal',
    }));
  }

  const scored = RECIPE_CATALOG.map((cat, order) => {
    const a = annotateCatalogRecipe(cat, effective, servings);
    return {
      a,
      order,
      forcedHits: forcedMatches(cat, forced),
      craveHits: cravingScore(cat, words),
      coverage: a.total ? a.matched / a.total : 0,
    };
  });

  let pool = forced.length > 0 ? scored.filter(x => x.forcedHits >= 1) : scored;
  if (words.length > 0) {
    const crave = pool.filter(x => x.craveHits > 0);
    // Si el antojo no coincide con nada se ignora; si coincide, manda sobre el resto
    if (crave.length > 0) pool = crave;
    else if (forced.length === 0) pool = scored.filter(x => x.coverage >= 0.5);
  }

  pool.sort(
    (x, y) =>
      y.forcedHits - x.forcedHits ||
      y.craveHits - x.craveHits ||
      y.coverage - x.coverage ||
      x.order - y.order,
  );

  const toAi = (r: Recipe): Recipe => ({
    ...r,
    id: uniqueId('recipe-ai'),
    sourceType: 'AI_GENERATED',
    source: 'KitchyLocal',
  });

  const results = pool.slice(0, max).map(x => toAi(x.a.recipe));
  if (results.length < 3 && forced.length > 0) {
    for (const g of genericRecipes(forced, servings)) {
      if (results.length >= 3) break;
      results.push(toAi(g));
    }
  }
  return results.slice(0, max);
}

export interface DeltaRow {
  name: string;
  requiredQuantity: number;
  availableQuantity: number;
  deficitQuantity: number;
  unit: string;
  isMissing: boolean;
}

/**
 * Comparativa receta/despensa para el Motor Delta. Compara por palabras y CONVIRTIENDO unidades (1 kg de pavo cubre
 * 200 g); antes se sumaban cantidades sin mirar la unidad y 1 kg aparecía como «1 g». Sal, aceite y similares no
 * cuentan como faltantes.
 */
export function computeRecipeDelta(recipe: Recipe, pantry: PantryLike[]): DeltaRow[] {
  return (recipe.ingredients || []).map(ing => {
    if (isStaple(ing.name)) {
      return {
        name: ing.name,
        requiredQuantity: ing.quantity,
        availableQuantity: ing.quantity,
        deficitQuantity: 0,
        unit: ing.unit,
        isMissing: false,
      };
    }
    const a = availabilityFor(pantry.filter(p => namesOverlap(p.name, ing.name)), ing.quantity, ing.unit);
    const round = (n: number) => Math.round(n * 100) / 100;
    const missing = !a.found || a.deficit > 1e-9;
    return {
      name: ing.name,
      requiredQuantity: ing.quantity,
      availableQuantity: round(a.available),
      deficitQuantity: round(a.deficit),
      unit: ing.unit,
      isMissing: missing,
    };
  });
}
