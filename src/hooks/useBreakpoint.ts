import { useWindowDimensions } from 'react-native';

export type BreakpointName = 'compact' | 'medium' | 'expanded';

export interface BreakpointInfo {
  /** compact: móvil vertical (<600) · medium: móvil horizontal / tablet vertical (600–839) · expanded: tablet horizontal (>=840) */
  name: BreakpointName;
  width: number;
  height: number;
  /** Pantalla baja (móvil en horizontal, <480): reducir paddings verticales y dejar scroll completo */
  isShort: boolean;
  isLandscape: boolean;
  /** Columnas recomendadas para listados de tarjetas (recetas, despensa) */
  columns: 1 | 2 | 3;
  /** Margen lateral recomendado en dp */
  horizontalMargin: number;
  /** Ancho máximo recomendado para formularios, chat y modales centrados */
  contentMaxWidth: number;
}

/** Cálculo puro (testeable) a partir de las dimensiones de la ventana. */
export function getBreakpoint(width: number, height: number): BreakpointInfo {
  const name: BreakpointName =
    width >= 840 ? 'expanded' : width >= 600 ? 'medium' : 'compact';
  const columns =
    name === 'expanded' ? (width >= 1100 ? 3 : 2) : name === 'medium' ? 2 : 1;
  return {
    name,
    width,
    height,
    isShort: height < 480,
    isLandscape: width > height,
    columns,
    horizontalMargin: name === 'compact' ? 16 : name === 'medium' ? 24 : 32,
    contentMaxWidth: name === 'compact' ? width : name === 'medium' ? 540 : 720,
  };
}

/** Breakpoint reactivo: se recalcula al girar el dispositivo o cambiar el tamaño de ventana (pantalla dividida). */
export function useBreakpoint(): BreakpointInfo {
  const { width, height } = useWindowDimensions();
  return getBreakpoint(width, height);
}
