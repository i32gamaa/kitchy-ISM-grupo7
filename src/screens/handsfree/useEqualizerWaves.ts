import { useEffect, useRef } from 'react';
import { Animated } from 'react-native';

/** Barras animadas del ecualizador de voz (7 barras a 60 FPS). Devuelve los valores animados. */
export function useEqualizerWaves(): Animated.Value[] {
  const wave1 = useRef(new Animated.Value(0.35)).current;
  const wave2 = useRef(new Animated.Value(0.75)).current;
  const wave3 = useRef(new Animated.Value(0.45)).current;
  const wave4 = useRef(new Animated.Value(1.0)).current;
  const wave5 = useRef(new Animated.Value(0.6)).current;
  const wave6 = useRef(new Animated.Value(0.3)).current;
  const wave7 = useRef(new Animated.Value(0.85)).current;

  // Animación continua del ecualizador auditivo
  useEffect(() => {
    const createLoop = (
      anim: Animated.Value,
      min: number,
      max: number,
      duration: number,
    ) => {
      return Animated.loop(
        Animated.sequence([
          Animated.timing(anim, {
            toValue: max,
            duration,
            useNativeDriver: true,
          }),
          Animated.timing(anim, {
            toValue: min,
            duration,
            useNativeDriver: true,
          }),
        ]),
      );
    };

    const a1 = createLoop(wave1, 0.2, 0.9, 320);
    const a2 = createLoop(wave2, 0.3, 1.0, 420);
    const a3 = createLoop(wave3, 0.15, 0.8, 270);
    const a4 = createLoop(wave4, 0.4, 1.0, 480);
    const a5 = createLoop(wave5, 0.25, 0.85, 360);
    const a6 = createLoop(wave6, 0.1, 0.7, 300);
    const a7 = createLoop(wave7, 0.3, 0.95, 400);

    a1.start();
    a2.start();
    a3.start();
    a4.start();
    a5.start();
    a6.start();
    a7.start();

    return () => {
      a1.stop();
      a2.stop();
      a3.stop();
      a4.stop();
      a5.stop();
      a6.stop();
      a7.stop();
    };
  }, [wave1, wave2, wave3, wave4, wave5, wave6, wave7]);

  return [wave1, wave2, wave3, wave4, wave5, wave6, wave7];
}
