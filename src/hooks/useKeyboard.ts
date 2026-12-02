import { useEffect, useState } from 'react';
import { Keyboard, KeyboardEvent, Platform } from 'react-native';

export interface KeyboardState {
  /** Alto del teclado en dp (0 si está oculto) */
  height: number;
  /** Coordenada Y (pantalla) del borde superior del teclado; null si está oculto */
  screenY: number | null;
}

/**
 * Estado del teclado virtual. Con `edgeToEdgeEnabled=true` (Android, targetSdk 36) el sistema IGNORA `adjustResize`:
 * el teclado se superpone a la app y hay que reservar el espacio a mano.
 */
export function useKeyboard(): KeyboardState {
  const [state, setState] = useState<KeyboardState>({
    height: 0,
    screenY: null,
  });

  useEffect(() => {
    const show = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      (e: KeyboardEvent) =>
        setState({
          height: e.endCoordinates?.height ?? 0,
          screenY: e.endCoordinates?.screenY ?? null,
        }),
    );
    const hide = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      () => setState({ height: 0, screenY: null }),
    );
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  return state;
}
