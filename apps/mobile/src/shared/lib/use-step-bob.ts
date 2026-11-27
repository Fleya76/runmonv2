import { useEffect } from 'react';
import {
  type SharedValue,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

/**
 * Respiration « idle » par paliers (2 images, pas d'interpolation), comme un
 * sprite : la valeur alterne entre 0 et `-amplitude`. Immobile si l'utilisateur
 * a demandé moins d'animations.
 */
export function useStepBob(amplitude = 4, intervalMs = 500): SharedValue<number> {
  const reduceMotion = useReducedMotion();
  const offset = useSharedValue(0);
  useEffect(() => {
    if (reduceMotion) return;
    offset.set(
      withRepeat(
        withSequence(
          withDelay(intervalMs, withTiming(-amplitude, { duration: 0 })),
          withDelay(intervalMs, withTiming(0, { duration: 0 })),
        ),
        -1,
      ),
    );
  }, [amplitude, intervalMs, reduceMotion, offset]);
  return offset;
}
