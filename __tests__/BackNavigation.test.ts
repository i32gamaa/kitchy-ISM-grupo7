import {
  resolveBackAction,
  mustCloseHandsFree,
  showBottomNavigation,
} from '../src/utils/backNavigation';

const state = (
  over: Partial<Parameters<typeof resolveBackAction>[0]> = {},
) => ({
  isAuthenticated: true,
  currentTab: 'home',
  isHandsFreeActive: false,
  ...over,
});

describe('botón atrás del sistema', () => {
  test('en manos libres cierra el modo cocina y NO salta a Inicio', () => {
    expect(
      resolveBackAction(state({ currentTab: 'cook', isHandsFreeActive: true })),
    ).toEqual({ type: 'closeHandsFree' });
  });

  test('en Cocinar (sin manos libres) vuelve a Inicio', () => {
    expect(resolveBackAction(state({ currentTab: 'cook' }))).toEqual({
      type: 'goToTab',
      tab: 'home',
    });
  });

  test('el chat vuelve a Hogares y las subpantallas a Inicio', () => {
    expect(resolveBackAction(state({ currentTab: 'social' }))).toEqual({
      type: 'goToTab',
      tab: 'houses',
    });
    expect(resolveBackAction(state({ currentTab: 'pantry' }))).toEqual({
      type: 'goToTab',
      tab: 'home',
    });
    expect(resolveBackAction(state({ currentTab: 'profile' }))).toEqual({
      type: 'goToTab',
      tab: 'home',
    });
  });

  test('en Inicio pide confirmar la salida; sin sesión lo gestiona el sistema', () => {
    expect(resolveBackAction(state())).toEqual({ type: 'confirmExit' });
    expect(resolveBackAction(state({ isAuthenticated: false }))).toEqual({
      type: 'ignore',
    });
  });
});

describe('modo cocina y barra de navegación', () => {
  test('si se sale de Cocinar con el modo activo debe cerrarse (si no, la barra quedaría oculta)', () => {
    expect(mustCloseHandsFree(true, 'home')).toBe(true);
    expect(mustCloseHandsFree(true, 'cook')).toBe(false);
    expect(mustCloseHandsFree(false, 'home')).toBe(false);
  });

  test('la barra se oculta solo en subpantallas y en manos libres', () => {
    expect(showBottomNavigation('home', false)).toBe(true);
    expect(showBottomNavigation('cook', false)).toBe(true);
    expect(showBottomNavigation('cook', true)).toBe(false);
    expect(showBottomNavigation('scan', false)).toBe(false);
    expect(showBottomNavigation('home', true)).toBe(true); // nunca queda oculta fuera de Cocinar
  });
});
