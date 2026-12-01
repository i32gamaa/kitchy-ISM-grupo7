/**
 * Factor por el que hay que multiplicar las cantidades de una receta.
 *
 * `persons` es el número de personas que van a comer (selector de raciones) y `recipeServings` las raciones para
 * las que está escrita la receta. Ej.: receta para 2 y comen 4 -> 2; receta para 4 y comen 2 -> 0,5.
 * Antes se enviaba `persons` tal cual como factor, de modo que cocinar una receta de 2 raciones para 2 personas
 * descontaba el doble de despensa.
 */
export function cookingScaleFactor(persons: number, recipeServings?: number): number {
  const p = Number.isFinite(persons) && persons > 0 ? persons : 1;
  const base = recipeServings && recipeServings > 0 ? recipeServings : 2;
  return Math.round((p / base) * 100) / 100;
}
