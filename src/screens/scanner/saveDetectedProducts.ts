import AsyncStorage from '@react-native-async-storage/async-storage';
import { DetectedProduct, InventoryItem } from '../../types';
import { sanitizeText, sanitizeNumber } from '../../utils/sanitizer';
import { addMultipleInventoryItems } from '../../store/inventorySlice';
import { reconcileScannedProducts } from '../../store/shoppingListSlice';
import { ApiService } from '../../services/api';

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
    const remainingDays = isRed ? 1 : isAmber ? 2 : 14;

    return {
      id: `scan-${Date.now()}-${idx}`,
      houseId,
      name: sanitizeText(p.name, 60),
      quantity: sanitizeNumber(p.quantity, 1, 0.1, 1000),
      unit: p.unit || 'ud',
      expirationDate:
        p.estimatedExpiration ||
        new Date(Date.now() + remainingDays * 24 * 3600 * 1000).toISOString(),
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
      urgencyLevel: isRed ? 'Red' : isAmber ? 'Amber' : 'Green',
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
