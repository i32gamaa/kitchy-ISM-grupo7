import React, { useRef } from 'react';
import { Animated, PanResponder, StyleSheet, Text, View } from 'react-native';
import { Colors } from '../../theme';
import { HapticFeedback } from '../../services/haptics';

/** Distancia (dp) a partir de la cual soltar el dedo responde al mensaje. */
export const REPLY_SWIPE_THRESHOLD = 56;
/** Recorrido máximo del mensaje al arrastrarlo (se frena con resistencia, como en WhatsApp). */
export const REPLY_SWIPE_MAX = 84;

/**
 * Decide si un movimiento es un deslizamiento horizontal hacia la derecha (y no un scroll vertical de la lista).
 * Pura y exportada para poder probarla.
 */
export function isReplySwipe(dx: number, dy: number): boolean {
  return dx > 12 && Math.abs(dx) > Math.abs(dy) * 1.6;
}

/** Al soltar el dedo: ¿se ha llegado al umbral para responder? */
export function shouldTriggerReply(dx: number): boolean {
  return dx >= REPLY_SWIPE_THRESHOLD;
}

/** Desplazamiento visible para un arrastre de `dx`: nunca hacia la izquierda y con resistencia al pasar el umbral. */
export function swipeOffset(dx: number): number {
  if (dx <= 0) return 0;
  if (dx <= REPLY_SWIPE_THRESHOLD) return dx;
  // pasado el umbral el mensaje avanza más despacio hasta el máximo
  return Math.min(
    REPLY_SWIPE_MAX,
    REPLY_SWIPE_THRESHOLD + (dx - REPLY_SWIPE_THRESHOLD) * 0.35,
  );
}

/**
 * Desliza el mensaje con el dedo hacia la derecha para responderlo (gesto de WhatsApp): aparece un icono de
 * respuesta, vibra al llegar al umbral y, al soltar, vuelve a su sitio y se activa la respuesta.
 */
export const SwipeToReply: React.FC<{
  onReply: () => void;
  children: React.ReactNode;
}> = ({ onReply, children }) => {
  const translateX = useRef(new Animated.Value(0)).current;
  const reachedThreshold = useRef(false);
  const onReplyRef = useRef(onReply);
  onReplyRef.current = onReply;

  const reset = () => {
    reachedThreshold.current = false;
    Animated.spring(translateX, {
      toValue: 0,
      useNativeDriver: true,
      bounciness: 6,
    }).start();
  };

  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => isReplySwipe(g.dx, g.dy),
      onPanResponderMove: (_, g) => {
        translateX.setValue(swipeOffset(g.dx));
        const past = shouldTriggerReply(g.dx);
        if (past && !reachedThreshold.current) {
          reachedThreshold.current = true;
          HapticFeedback.impactAsync(); // confirma al dedo que al soltar se responderá
        } else if (!past) {
          reachedThreshold.current = false;
        }
      },
      onPanResponderRelease: (_, g) => {
        if (shouldTriggerReply(g.dx)) onReplyRef.current();
        reset();
      },
      onPanResponderTerminate: reset,
    }),
  ).current;

  const iconOpacity = translateX.interpolate({
    inputRange: [0, REPLY_SWIPE_THRESHOLD * 0.5, REPLY_SWIPE_THRESHOLD],
    outputRange: [0, 0.4, 1],
    extrapolate: 'clamp',
  });
  const iconScale = translateX.interpolate({
    inputRange: [0, REPLY_SWIPE_THRESHOLD],
    outputRange: [0.5, 1],
    extrapolate: 'clamp',
  });

  return (
    <View testID="swipe-to-reply" {...pan.panHandlers}>
      {/* Icono de respuesta que se revela detrás del mensaje */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.replyIconWrap,
          { opacity: iconOpacity, transform: [{ scale: iconScale }] },
        ]}
      >
        <Text style={styles.replyIcon}>↩</Text>
      </Animated.View>
      <Animated.View style={{ transform: [{ translateX }] }}>
        {children}
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  replyIconWrap: {
    position: 'absolute',
    left: 8,
    top: 0,
    bottom: 0,
    width: 36,
    justifyContent: 'center',
    alignItems: 'center',
  },
  replyIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    overflow: 'hidden',
    textAlign: 'center',
    textAlignVertical: 'center',
    lineHeight: 32,
    fontSize: 18,
    color: Colors.primaryGreen,
    backgroundColor: 'rgba(0, 230, 118, 0.16)',
  },
});
