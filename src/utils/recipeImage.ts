import { Recipe } from '../types';
import { ImageMatchingService } from '../services/imageMatchingService';

/**
 * Tipo de plato -> producto "representativo" cuya fotografía ya está verificada en el motor de imágenes.
 * El orden importa: lo más específico va primero (una "tortilla de queso" es una tortilla, no un queso).
 */
const DISH_RULES: Array<{ test: RegExp; subject: string }> = [
  {
    test: /tortilla\s+(de\s+)?(patata|española|espanola)/i,
    subject: 'Tortilla de patatas',
  },
  { test: /\btortilla\b/i, subject: 'Tortilla de patatas' },
  { test: /\bpaella\b/i, subject: 'Paella valenciana' },
  { test: /\b(gazpacho|salmorejo)\b/i, subject: 'Gazpacho' },
  { test: /\bcroqueta/i, subject: 'Croquetas' },
  { test: /\bpizza\b/i, subject: 'Pizza' },
  {
    test: /\b(pasta|espagueti|espaguetis|macarron|macarrones|tallarin|tallarines|fideos|lasa[ñn]a)\b/i,
    subject: 'Pasta',
  },
  { test: /\b(arroz|risotto)\b/i, subject: 'Arroz' },
  { test: /\b(ensalada|poke|bowl)\b/i, subject: 'Ensalada' },
  { test: /\b(salm[oó]n)\b/i, subject: 'Salmón' },
  {
    test: /\b(merluza|bacalao|dorada|lubina|pescado|at[uú]n|gambas?|calamar(es)?)\b/i,
    subject: 'Merluza',
  },
  { test: /\b(pollo|pechuga|pavo)\b/i, subject: 'Pechuga de pollo' },
  {
    test: /\b(ternera|cerdo|carne|hamburguesa|solomillo|filete|lomo|chuleta)\b/i,
    subject: 'Ternera',
  },
  { test: /\b(huevo|huevos|revuelto|omelette)\b/i, subject: 'Huevos' },
  {
    test: /\b(taco|tacos|quesadilla|fajita|burrito)s?\b/i,
    subject: 'Tortillas de trigo',
  },
  { test: /\b(sopa|crema|caldo|puré|pure)\b/i, subject: 'Verduras' },
  {
    test: /\b(verdura|verduras|salteado|calabac[ií]n|berenjena|champi[ñn]ones?)\b/i,
    subject: 'Verduras',
  },
  { test: /\b(queso)\b/i, subject: 'Queso' },
  { test: /\b(tomate)\b/i, subject: 'Tomate' },
];

/** Origen de las recetas cuyas fotos NO se pueden fiar (generadas o creadas a mano con una foto genérica). */
const AUTO_IMAGE_SOURCES = new Set(['AI_GENERATED', 'USER_CREATED']);

/**
 * Foto que se asemeja al plato, deducida del título (y, si no basta, de los ingredientes).
 * Devuelve siempre una URL (la genérica de plato si no reconoce nada).
 */
export function matchRecipeImage(
  title: string,
  ingredientNames: string[] = [],
): string {
  const text = title || '';
  for (const rule of DISH_RULES) {
    if (rule.test.test(text)) {
      return ImageMatchingService.matchProductImage(rule.subject, '').imageUrl;
    }
  }
  // Sin pista en el título: el ingrediente principal (el primero)
  for (const name of ingredientNames.slice(0, 3)) {
    for (const rule of DISH_RULES) {
      if (rule.test.test(name)) {
        return ImageMatchingService.matchProductImage(rule.subject, '')
          .imageUrl;
      }
    }
  }
  return ImageMatchingService.matchProductImage(text, '').imageUrl;
}

/**
 * Imagen que debe mostrarse para una receta: las generadas por IA o creadas a mano se recalculan por tipo de
 * plato (la foto que traían era una genérica o no correspondía: p. ej. una pizza para una tortilla); el resto
 * conserva la suya y, si no tiene, se deduce igualmente.
 */
export function resolveRecipeImage(
  recipe: Pick<Recipe, 'title' | 'imageUrl' | 'sourceType' | 'ingredients'>,
): string {
  const names = (recipe.ingredients || []).map(i => i.name);
  const mustRecompute =
    !!recipe.sourceType && AUTO_IMAGE_SOURCES.has(recipe.sourceType);
  if (!recipe.imageUrl || mustRecompute) {
    return matchRecipeImage(recipe.title, names);
  }
  return recipe.imageUrl;
}
