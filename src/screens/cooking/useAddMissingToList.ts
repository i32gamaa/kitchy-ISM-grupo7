import { useCallback } from 'react';
import { useAppDispatch, useAppSelector } from '../../store';
import { Recipe, RecipeIngredient, ShoppingItem } from '../../types';
import { ShoppingListSync } from '../../services/shoppingListSync';
import { KitchyAlert } from '../../services/kitchyAlert';
import { HapticFeedback } from '../../services/haptics';
import { normalizeText } from '../../utils/ingredientMatching';
import { categorizeProduct } from '../../utils/sanitizer';

/** Cantidad a comprar: lo que falta (si se conoce) o la cantidad de la receta, escalada a las raciones elegidas. */
function quantityToBuy(ing: RecipeIngredient, recipe: Recipe, targetPersons: number): number {
  const scale = targetPersons / (recipe.servings || targetPersons || 2);
  const base =
    typeof ing.deficitQuantity === 'number' && ing.deficitQuantity > 0
      ? ing.deficitQuantity
      : ing.quantity;
  // Las recetas del motor local ya vienen escaladas a las raciones elegidas (scale = 1)
  const q = Math.round(base * scale * 10) / 10;
  return q > 0 ? q : 1;
}

/**
 * Añade a la lista de la compra del hogar activo los ingredientes que faltan de una receta.
 * UI optimista (ShoppingListSync.addMany revierte en silencio si el servidor falla) y sin duplicar lo que ya
 * está pendiente en la lista.
 */
export function useAddMissingToList() {
  const dispatch = useAppDispatch();
  const activeHouse = useAppSelector(s => s.auth.activeHouse);
  const userId = useAppSelector(s => s.auth.userId);
  const shoppingItems = useAppSelector(s => s.shoppingList.items);

  return useCallback(
    (recipe: Recipe, ingredients: RecipeIngredient[], targetPersons: number) => {
      if (!activeHouse?.id || ingredients.length === 0) return;
      HapticFeedback.impactAsync();

      const pending = new Set(
        shoppingItems.filter(i => !i.isChecked).map(i => normalizeText(i.name)),
      );
      const fresh = ingredients.filter(i => !pending.has(normalizeText(i.name)));
      const already = ingredients.length - fresh.length;

      if (fresh.length === 0) {
        KitchyAlert.show(
          'Ya está en la lista',
          ingredients.length === 1
            ? `"${ingredients[0].name}" ya está pendiente en tu lista de la compra.`
            : 'Todos esos ingredientes ya están pendientes en tu lista de la compra.',
        );
        return;
      }

      const now = Date.now();
      const items: ShoppingItem[] = fresh.map((ing, idx) => ({
        id: `recipe-missing-${now}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        houseId: activeHouse.id,
        name: ing.name,
        quantity: quantityToBuy(ing, recipe, targetPersons),
        unit: ing.unit || 'ud',
        isChecked: false,
        source: 'RecipeDelta',
        addedByUserId: userId || '',
        createdAt: new Date().toISOString(),
        category: categorizeProduct(ing.name).category,
      }));

      ShoppingListSync.addMany(dispatch, activeHouse.id, items).catch(() => {});

      const names = fresh.map(i => i.name).join(', ');
      KitchyAlert.show(
        fresh.length === 1 ? 'Añadido a la lista' : 'Añadidos a la lista',
        `${names} ${fresh.length === 1 ? 'se ha añadido' : 'se han añadido'} a la lista de la compra de ${activeHouse.name}.` +
          (already > 0 ? ` (${already} ya estaba${already === 1 ? '' : 'n'} en la lista)` : ''),
      );
    },
    [activeHouse, userId, shoppingItems, dispatch],
  );
}
