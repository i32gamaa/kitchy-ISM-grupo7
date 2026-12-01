import { ShoppingItem } from '../types';
import { ApiService } from './api';
import { KitchyAlert } from './kitchyAlert';
import {
  addShoppingItem,
  addMultipleShoppingItems,
  removeShoppingItem,
  toggleCheckItem,
  clearCheckedItems,
  replaceShoppingItem,
  setShoppingList,
} from '../store/shoppingListSlice';

type Dispatch = (action: any) => any;

const GUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Los ítems creados en local llevan un id temporal hasta que el servidor confirma su GUID. */
const isServerId = (id: string) => GUID_REGEX.test(id);

const notifySyncFailure = (what: string) =>
  KitchyAlert.show(
    'Sin conexión con el servidor',
    `No se pudo ${what}. Se ha revertido el cambio; inténtalo de nuevo cuando recuperes la conexión.`
  );

/**
 * Sincronización de la lista de la compra con el backend (Offline-First con UI optimista):
 * el cambio se aplica al instante en Redux, se envía al servidor y, si falla, se revierte con un aviso.
 * Por qué: la lista es colaborativa; sin esto cada móvil tenía su propia lista y nunca se compartía.
 */
export const ShoppingListSync = {
  /** Recarga la lista del hogar desde el servidor (si no hay red conserva la que hay). */
  async load(dispatch: Dispatch, houseId: string): Promise<void> {
    if (!houseId) return;
    const items = await ApiService.getShoppingList(houseId);
    if (items) dispatch(setShoppingList(items));
  },

  async add(dispatch: Dispatch, houseId: string, item: ShoppingItem): Promise<void> {
    dispatch(addShoppingItem(item));
    const created = await ApiService.addShoppingItem(houseId, item);
    if (created) {
      dispatch(replaceShoppingItem({ tempId: item.id, item: { ...created, category: item.category, imageUrl: item.imageUrl ?? created.imageUrl } }));
    } else {
      dispatch(removeShoppingItem(item.id));
      notifySyncFailure('añadir el producto a la lista');
    }
  },

  async addMany(dispatch: Dispatch, houseId: string, items: ShoppingItem[]): Promise<void> {
    dispatch(addMultipleShoppingItems(items));
    await Promise.all(
      items.map(async (item) => {
        const created = await ApiService.addShoppingItem(houseId, item);
        if (created) {
          dispatch(replaceShoppingItem({ tempId: item.id, item: { ...created, category: item.category } }));
        } else {
          dispatch(removeShoppingItem(item.id));
        }
      })
    );
  },

  async toggle(dispatch: Dispatch, houseId: string, item: ShoppingItem): Promise<void> {
    dispatch(toggleCheckItem(item.id));
    if (!isServerId(item.id)) return; // aún pendiente de confirmar: el alta ya enviará su estado
    const ok = await ApiService.updateShoppingItem(houseId, item.id, { isChecked: !item.isChecked });
    if (!ok) {
      dispatch(toggleCheckItem(item.id));
      notifySyncFailure('actualizar el producto');
    }
  },

  async remove(dispatch: Dispatch, houseId: string, item: ShoppingItem): Promise<void> {
    dispatch(removeShoppingItem(item.id));
    if (!isServerId(item.id)) return;
    const ok = await ApiService.deleteShoppingItem(houseId, item.id);
    if (!ok) {
      dispatch(addShoppingItem(item));
      notifySyncFailure('eliminar el producto');
    }
  },

  async clearChecked(dispatch: Dispatch, houseId: string, checkedItems: ShoppingItem[]): Promise<void> {
    dispatch(clearCheckedItems());
    const ok = await ApiService.clearCheckedShoppingItems(houseId);
    if (!ok) {
      dispatch(addMultipleShoppingItems(checkedItems));
      notifySyncFailure('limpiar los productos comprados');
    }
  },
};
