import { useEffect, useRef } from 'react';
import { Animated } from 'react-native';

/** Animación de entrada (fade + deslizamiento) cada vez que cambia el paso. */
export function useStepTransition(currentStepIndex: number) {
  // Transiciones fluidas de Paso a Paso (fade + slide vertical suave)
  const stepFadeAnim = useRef(new Animated.Value(1)).current;
  const stepSlideAnim = useRef(new Animated.Value(0)).current;

  // Transición animada al cambiar de paso
  useEffect(() => {
    stepFadeAnim.setValue(0);
    stepSlideAnim.setValue(14);
    Animated.parallel([
      Animated.timing(stepFadeAnim, {
        toValue: 1,
        duration: 260,
        useNativeDriver: true,
      }),
      Animated.timing(stepSlideAnim, {
        toValue: 0,
        duration: 260,
        useNativeDriver: true,
      }),
    ]).start();
  }, [currentStepIndex, stepFadeAnim, stepSlideAnim]);

  return { stepFadeAnim, stepSlideAnim };
}
