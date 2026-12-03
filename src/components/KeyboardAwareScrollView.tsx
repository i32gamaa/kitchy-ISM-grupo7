import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
} from 'react';
import {
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollView,
  ScrollViewProps,
  TextInput,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';
import { useKeyboard } from '../hooks/useKeyboard';
import { keyboardScrollProps } from './KeyboardSafeView';

export interface KeyboardAwareScrollViewHandle {
  /** Desplaza el scroll para que el input enfocado quede por encima del teclado */
  scrollToFocusedInput: () => void;
}

/**
 * Cuánto hay que desplazar el scroll para que un campo (cuyo borde inferior está en `inputBottom`, coordenadas de
 * pantalla) quede por encima del teclado (`keyboardTop`) con `margin` de respiro. 0 si ya se ve.
 */
export function computeScrollDelta(
  inputBottom: number,
  keyboardTop: number | null,
  margin = 32,
): number {
  if (keyboardTop == null) return 0;
  const overlap = inputBottom + margin - keyboardTop;
  return overlap > 0 ? overlap : 0;
}

/**
 * ScrollView para formularios: reserva el espacio del teclado y desplaza el campo activo a la vista (con un margen
 * de 32dp). Sustituye a `KeyboardAvoidingView` en Android con edge-to-edge, donde el sistema no reduce la ventana.
 */
export const KeyboardAwareScrollView = forwardRef<
  KeyboardAwareScrollViewHandle,
  ScrollViewProps & { margin?: number }
>(
  (
    {
      children,
      onScroll,
      margin = 32,
      contentContainerStyle,
      testID = 'keyboard-aware-scroll',
      ...rest
    },
    ref,
  ) => {
    // RN 0.88 tipa la instancia del ScrollView de forma incompatible con useRef<ScrollView>; se usa `any` solo aquí
    const scrollRef = useRef<any>(null);
    const scrollY = useRef(0);
    const { height: keyboardHeight, screenY } = useKeyboard();
    const { height: windowHeight } = useWindowDimensions();
    const screenYRef = useRef<number | null>(null);
    // Borde superior del teclado: el que informa el sistema o, si falta, alto de ventana menos alto del teclado
    screenYRef.current =
      screenY ?? (keyboardHeight > 0 ? windowHeight - keyboardHeight : null);

    const scrollToFocusedInput = useCallback(() => {
      const input: any = (TextInput as any).State?.currentlyFocusedInput?.();
      if (!input || !scrollRef.current || screenYRef.current == null) return;
      input.measureInWindow((_x: number, y: number, _w: number, h: number) => {
        const delta = computeScrollDelta(y + h, screenYRef.current, margin);
        if (delta > 0)
          scrollRef.current?.scrollTo({
            y: scrollY.current + delta,
            animated: true,
          });
      });
    }, [margin]);

    useImperativeHandle(ref, () => ({
      scrollToFocusedInput: () => {
        setTimeout(scrollToFocusedInput, 60);
      },
    }));

    // Al aparecer el teclado, llevar a la vista el campo que se está editando
    useEffect(() => {
      if (keyboardHeight <= 0) return;
      const t = setTimeout(scrollToFocusedInput, 80);
      return () => clearTimeout(t);
    }, [keyboardHeight, scrollToFocusedInput]);

    // Espacio reservado para el teclado como margen inferior del contenido (NO como hijo: si el contenido está en
    // fila, un hijo extra quedaría al lado del formulario en vez de debajo y no permitiría desplazar hasta el último campo)
    const flat = StyleSheet.flatten(contentContainerStyle) || {};
    const basePadding = (flat.paddingBottom ??
      flat.paddingVertical ??
      flat.padding ??
      0) as number;
    const contentStyle = [
      contentContainerStyle,
      { paddingBottom: basePadding + keyboardHeight },
    ];

    const handleScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      scrollY.current = e.nativeEvent.contentOffset.y;
      onScroll?.(e);
    };

    return (
      <ScrollView
        ref={scrollRef}
        {...keyboardScrollProps}
        {...rest}
        scrollEventThrottle={16}
        onScroll={handleScroll}
        contentContainerStyle={contentStyle}
        testID={testID}
      >
        {children}
      </ScrollView>
    );
  },
);
