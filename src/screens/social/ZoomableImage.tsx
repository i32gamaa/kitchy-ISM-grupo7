import React, { useRef, useState } from 'react';
import {
  Animated,
  GestureResponderEvent,
  PanResponder,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

export const MIN_ZOOM = 1;
export const MAX_ZOOM = 5;
const DOUBLE_TAP_MS = 280;
const DOUBLE_TAP_ZOOM = 2.5;
const BUTTON_STEP = 1.5;

/** Limita el zoom entre el tamaño original y el máximo. Pura y exportada para poder probarla. */
export function clampZoom(value: number): number {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, value));
}

/** Distancia entre dos dedos (para el gesto de pellizco). */
export function touchDistance(
  a: { pageX: number; pageY: number },
  b: { pageX: number; pageY: number },
): number {
  return Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY);
}

/**
 * Imagen con zoom: pellizco con dos dedos para acercar/alejar, arrastre con un dedo para moverla cuando está
 * ampliada, doble toque para alternar zoom y botones +/− como alternativa sin gestos. Al volver a 1x se recentra.
 */
export const ZoomableImage: React.FC<{ uri: string }> = ({ uri }) => {
  const scale = useRef(new Animated.Value(1)).current;
  const translateX = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(0)).current;
  const [zoomLabel, setZoomLabel] = useState(1);

  const state = useRef({
    scale: 1,
    x: 0,
    y: 0,
    startScale: 1,
    startDist: 0,
    startX: 0,
    startY: 0,
    lastTap: 0,
  }).current;

  const apply = (nextScale: number, x = state.x, y = state.y) => {
    const s = clampZoom(nextScale);
    state.scale = s;
    // A 1x la imagen siempre vuelve al centro; ampliada se deja mover
    state.x = s === 1 ? 0 : x;
    state.y = s === 1 ? 0 : y;
    scale.setValue(s);
    translateX.setValue(state.x);
    translateY.setValue(state.y);
    setZoomLabel(Math.round(s * 10) / 10);
  };

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (e: GestureResponderEvent) => {
        state.startScale = state.scale;
        state.startX = state.x;
        state.startY = state.y;
        state.startDist = 0;
        const now = Date.now();
        if (e.nativeEvent.touches.length === 1) {
          if (now - state.lastTap < DOUBLE_TAP_MS) {
            apply(state.scale > 1 ? 1 : DOUBLE_TAP_ZOOM);
            state.lastTap = 0;
          } else {
            state.lastTap = now;
          }
        }
      },
      onPanResponderMove: (e, g) => {
        const touches = e.nativeEvent.touches;
        if (touches.length >= 2) {
          const d = touchDistance(touches[0], touches[1]);
          if (!state.startDist) {
            state.startDist = d;
            state.startScale = state.scale;
          }
          apply(state.startScale * (d / state.startDist));
        } else if (state.scale > 1) {
          state.startDist = 0;
          apply(state.scale, state.startX + g.dx, state.startY + g.dy);
        }
      },
    }),
  ).current;

  return (
    <View style={styles.wrap}>
      <View style={styles.gestureArea} {...pan.panHandlers} testID="zoom-area">
        <Animated.Image
          source={{ uri }}
          style={[
            styles.image,
            { transform: [{ translateX }, { translateY }, { scale }] },
          ]}
          resizeMode="contain"
        />
      </View>

      <View style={styles.controls}>
        <TouchableOpacity
          style={styles.zoomBtn}
          onPress={() => apply(state.scale / BUTTON_STEP)}
          accessibilityLabel="Alejar imagen"
          testID="zoom-out"
        >
          <Text style={styles.zoomBtnText}>−</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.zoomLabelBtn}
          onPress={() => apply(1)}
          accessibilityLabel="Tamaño original"
          testID="zoom-reset"
        >
          <Text style={styles.zoomLabel}>{`${zoomLabel}x`}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.zoomBtn}
          onPress={() => apply(state.scale * BUTTON_STEP)}
          accessibilityLabel="Acercar imagen"
          testID="zoom-in"
        >
          <Text style={styles.zoomBtnText}>+</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { flex: 1, width: '100%' },
  gestureArea: {
    flex: 1,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
  },
  image: { width: '100%', height: '100%' },
  controls: {
    flexDirection: 'row',
    alignSelf: 'center',
    alignItems: 'center',
    marginTop: 12,
    gap: 10,
  },
  zoomBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoomBtnText: { color: '#FFFFFF', fontSize: 26, lineHeight: 30 },
  zoomLabelBtn: {
    minWidth: 64,
    height: 48,
    borderRadius: 24,
    paddingHorizontal: 12,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoomLabel: { color: '#FFFFFF', fontSize: 14, fontWeight: '600' },
});
