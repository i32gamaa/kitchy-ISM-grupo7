import React from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  StyleProp,
  ViewStyle,
} from 'react-native';

/**
 * Contenedor consciente del teclado virtual. Imprescindible dentro de un `Modal`: en Android un Modal es otra
 * ventana y el `adjustResize` de la actividad no le llega, así que sin esto el teclado tapa lo que se escribe.
 * (Regla de layout del proyecto: cero escritura a ciegas.)
 */
export const KeyboardSafeView: React.FC<{
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}> = ({ children, style }) => (
  <KeyboardAvoidingView
    behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    style={[{ flex: 1 }, style]}
  >
    {children}
  </KeyboardAvoidingView>
);

/** Propiedades que debe llevar todo ScrollView/FlatList con inputs o botones de envío. */
export const keyboardScrollProps = {
  keyboardShouldPersistTaps: 'handled' as const,
  keyboardDismissMode: 'on-drag' as const,
};
