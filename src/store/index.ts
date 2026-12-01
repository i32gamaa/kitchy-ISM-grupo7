import { combineReducers, configureStore } from '@reduxjs/toolkit';
import { TypedUseSelectorHook, useDispatch, useSelector } from 'react-redux';
import authReducer from './authSlice';
import inventoryReducer from './inventorySlice';
import shoppingListReducer from './shoppingListSlice';
import recipesReducer from './recipesSlice';
import hardwareReducer from './hardwareSlice';
import houseSocialReducer from './houseSocialSlice';

const appReducer = combineReducers({
  auth: authReducer,
  inventory: inventoryReducer,
  shoppingList: shoppingListReducer,
  recipes: recipesReducer,
  hardware: hardwareReducer,
  houseSocial: houseSocialReducer,
});

/**
 * Al cerrar sesión TODO el estado vuelve a su valor inicial. Así ningún dato del usuario anterior
 * (despensa, lista, chat, recetas, hogares) puede verse desde la siguiente cuenta del mismo dispositivo.
 */
const rootReducer = (state: ReturnType<typeof appReducer> | undefined, action: { type: string }) =>
  appReducer(action.type === 'auth/logout' ? undefined : state, action as any);

export const store = configureStore({
  reducer: rootReducer,
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: false,
    }),
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;

export const useAppDispatch = () => useDispatch<AppDispatch>();
export const useAppSelector: TypedUseSelectorHook<RootState> = useSelector;

