export type AppTab =
  | 'home'
  | 'list'
  | 'cook'
  | 'houses'
  | 'scan'
  | 'profile'
  | 'pantry'
  | 'social';

export type BackAction =
  | { type: 'ignore' }
  | { type: 'goToTab'; tab: AppTab }
  | { type: 'closeHandsFree' }
  | { type: 'confirmExit' };

const SUB_SCREENS: AppTab[] = ['scan', 'profile', 'pantry', 'social'];

export const isSubScreenTab = (tab: string) =>
  SUB_SCREENS.includes(tab as AppTab);

/**
 * Qué hace el botón/gesto "atrás" del sistema (Android):
 * - sin sesión: lo gestiona el sistema;
 * - chat del hogar -> Hogares;
 * - modo cocina (manos libres) -> se cierra y se queda en Cocinar (antes saltaba a Inicio y dejaba el modo activo);
 * - otras subpantallas y pestañas -> Inicio;
 * - en Inicio -> confirmar salida.
 */
export function resolveBackAction(state: {
  isAuthenticated: boolean;
  currentTab: string;
  isHandsFreeActive: boolean;
}): BackAction {
  const { isAuthenticated, currentTab, isHandsFreeActive } = state;
  if (!isAuthenticated) return { type: 'ignore' };
  if (currentTab === 'social') return { type: 'goToTab', tab: 'houses' };
  if (isHandsFreeActive) return { type: 'closeHandsFree' };
  if (isSubScreenTab(currentTab) || currentTab !== 'home')
    return { type: 'goToTab', tab: 'home' };
  return { type: 'confirmExit' };
}

/** El modo cocina solo puede estar activo dentro de la pestaña Cocinar. */
export const mustCloseHandsFree = (
  isHandsFreeActive: boolean,
  currentTab: string,
) => isHandsFreeActive && currentTab !== 'cook';

/** La barra de navegación se oculta en subpantallas y mientras se cocina en manos libres (tapaba los comandos). */
export const showBottomNavigation = (
  currentTab: string,
  isHandsFreeActive: boolean,
) =>
  !isSubScreenTab(currentTab) && !(isHandsFreeActive && currentTab === 'cook');
