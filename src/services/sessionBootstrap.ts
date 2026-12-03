import { House } from '../types';
import { ApiService } from './api';
import { setHouses, setActiveHouse, setAvatarUrl } from '../store/authSlice';
import { resolveAvatarUrl } from '../utils/avatar';
import { setInventory } from '../store/inventorySlice';
import { ShoppingListSync } from './shoppingListSync';
import { setShoppingList } from '../store/shoppingListSlice';
import { clearSocialState } from '../store/houseSocialSlice';
import { setCurrentTab } from '../store/hardwareSlice';

/**
 * Prepara los datos de la sesión recién autenticada (login, registro o restauración al abrir la app).
 *
 * Por qué: el estado inicial de Redux contiene datos de demostración de un hogar concreto. Sin este paso un
 * usuario nuevo vería la despensa, el chat y los hogares de otras personas. Aquí se vacían esos datos, se cargan
 * los hogares REALES del usuario y el inventario del hogar activo. Un usuario sin hogar queda en la pestaña
 * Hogares para crear uno o unirse con un código.
 */
export async function bootstrapSessionData(
  dispatch: (action: any) => any,
  preferredHouseId?: string | null,
): Promise<House[]> {
  dispatch(setInventory([]));
  dispatch(setShoppingList([]));
  dispatch(clearSocialState());

  // La foto de perfil vive en el servidor: se recupera al abrir sesión (sin foto -> inicial del nombre)
  const profile = await ApiService.get<{ avatarUrl?: string | null }>(
    '/api/user/profile',
  );
  dispatch(setAvatarUrl(resolveAvatarUrl(profile?.avatarUrl)));

  const houses = await ApiService.getHouses();
  dispatch(setHouses({ houses, preferredHouseId }));

  const active = houses.find(h => h.id === preferredHouseId) ?? houses[0];
  if (active) {
    const items = await ApiService.getInventory(active.id);
    dispatch(setInventory(items));
    await ShoppingListSync.load(dispatch, active.id);
  } else {
    dispatch(setCurrentTab('houses'));
  }
  return houses;
}

/**
 * Cambia el hogar activo y recarga sus datos. Se vacían primero el inventario y la lista de la compra para que
 * nunca se vea ni un instante la despensa del hogar anterior (aunque el nuevo esté vacío o no haya red).
 */
export async function switchActiveHouse(
  dispatch: (action: any) => any,
  houseId: string,
): Promise<void> {
  dispatch(setActiveHouse(houseId));
  dispatch(setInventory([]));
  dispatch(setShoppingList([]));

  const items = await ApiService.getInventory(houseId);
  dispatch(setInventory(items));
  await ShoppingListSync.load(dispatch, houseId);
}
