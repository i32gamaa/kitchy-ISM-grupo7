import AsyncStorage from '@react-native-async-storage/async-storage';
import { DetectedProduct, InventoryItem } from '../../types';
import { sanitizeText, sanitizeNumber } from '../../utils/sanitizer';
import { addMultipleInventoryItems } from '../../store/inventorySlice';
import { reconcileScannedProducts } from '../../store/shoppingListSlice';
import { ApiService } from '../../services/api';
import { KitchyAlert } from '../../services/kitchyAlert';

/**
 * Un usuario sin hogar no puede guardar alimentos (no hay despensa donde ponerlos). Si no hay hogar activo avisa de
 * que hay que crear uno o unirse con un código y devuelve false para que quien llama aborte el guardado.
 */
export function ensureActiveHouse(
  houseId: string | undefined | null,
  action: string = 'guardar productos en la despensa',
): boolean {
  if (houseId) return true;
  KitchyAlert.show(
    'Necesitas un hogar',
    `Crea un hogar o únete a uno con un código antes de ${action}.`,
  );
  return false;
}

/** Convierte los productos detectados en artículos de inventario del hogar y usuario indicados. */
export function buildInventoryItems(
  detected: DetectedProduct[],
  houseId: string,
  userId: string,
): InventoryItem[] {
  return detected.map((p, idx) => {
    const isRed =
      p.category === 'Carne' || p.name.toLowerCase().includes('pollo');
    const isAmber =
      p.category === 'Lácteos y Huevos' ||
      p.name.toLowerCase().includes('huevo');
    // Sin fecha explícita se estima por categoría; con fecha (elegida a mano o leída del ticket) manda la fecha
    const fallbackDays = isRed ? 1 : isAmber ? 2 : 14;
    const expirationDate =
      p.estimatedExpiration ||
      new Date(Date.now() + fallbackDays * 24 * 3600 * 1000).toISOString();
    const expMs = new Date(expirationDate).getTime();
    const remainingDays =
      p.estimatedExpiration && !isNaN(expMs)
        ? Math.max(0, Math.ceil((expMs - Date.now()) / (24 * 3600 * 1000)))
        : fallbackDays;
    const urgencyLevel: InventoryItem['urgencyLevel'] = p.estimatedExpiration
      ? remainingDays <= 1
        ? 'Red'
        : remainingDays <= 2
        ? 'Amber'
        : 'Green'
      : isRed
      ? 'Red'
      : isAmber
      ? 'Amber'
      : 'Green';

    return {
      id: `scan-${Date.now()}-${idx}`,
      houseId,
      name: sanitizeText(p.name, 60),
      quantity: sanitizeNumber(p.quantity, 1, 0.1, 1000),
      unit: p.unit || 'ud',
      expirationDate,
      location:
        p.category === 'Carne' ||
        p.category === 'Pescado' ||
        p.category === 'Lácteos y Huevos'
          ? 'En la nevera'
          : 'Despensa',
      // Los productos añadidos a mano no llevan precio (0): no se inventa uno
      price: p.unitPrice > 0 ? sanitizeNumber(p.unitPrice, 1.5, 0.01, 1000) : 0,
      purchaseDate: new Date().toISOString(),
      addedByUserId: userId,
      urgencyLevel,
      remainingDays,
      imageUrl: p.imageUrl,
      category: p.category,
    };
  });
}

/**
 * Guarda los productos detectados en el inventario:
 * 1. Redux inmediato (UI optimista) + conciliación con la lista de la compra (fuzzy matching).
 * 2. Caché local en AsyncStorage (Offline-First).
 * 3. Sincronización en segundo plano con el backend (/api/inventory y /api/shoppinglist/reconcile).
 * Devuelve los artículos creados.
 */
export async function saveDetectedProducts(
  dispatch: (action: any) => any,
  detected: DetectedProduct[],
  houseId: string,
  userId: string,
): Promise<InventoryItem[]> {
  const newItems = buildInventoryItems(detected, houseId, userId);

  dispatch(addMultipleInventoryItems(newItems));
  dispatch(reconcileScannedProducts(detected.map(p => ({ name: p.name }))));

  try {
    const cached = await AsyncStorage.getItem('@kitchy_inventory_cache');
    const parsed = cached ? JSON.parse(cached) : [];
    await AsyncStorage.setItem(
      '@kitchy_inventory_cache',
      JSON.stringify([...newItems, ...parsed]),
    );
  } catch {
    // tolerante a fallos
  }

  newItems.forEach(item => {
    ApiService.addInventoryItem(houseId, item).catch(() => {});
  });
  ApiService.reconcileShoppingList(houseId, detected).catch(() => {});

  return newItems;
}
