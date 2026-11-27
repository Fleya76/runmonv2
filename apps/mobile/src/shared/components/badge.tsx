import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { Text } from '@/shared/components/ui/text';
import { cn } from '@/shared/lib/utils';

/**
 * Pastille posée sur le coin d'une action : un nombre (`count`) ou un « ! » doré
 * qui sautille (`alert`, une récompense attend). Décorative : l'action porteuse
 * annonce la même information dans son libellé accessible.
 */
export function Badge({ count, alert = false }: { count?: number; alert?: boolean }) {
  const reduceMotion = useReducedMotion();
  const offset = useSharedValue(0);

  useEffect(() => {
    if (!alert || reduceMotion) return;
    // Saut par paliers (pas d'interpolation) : 2 images, comme un sprite.
    offset.set(
      withRepeat(
        withSequence(
          withDelay(600, withTiming(-3, { duration: 0 })),
          withDelay(600, withTiming(0, { duration: 0 })),
        ),
        -1,
      ),
    );
  }, [alert, reduceMotion, offset]);

  const hop = useAnimatedStyle(() => ({ transform: [{ translateY: offset.get() }] }));

  if (!alert && !count) return null;
  return (
    <Animated.View
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      className="absolute -right-2 -top-2"
      style={hop}
    >
      <View
        className={cn(
          'border-night-950 h-6 min-w-6 items-center justify-center border-2 px-1',
          alert ? 'bg-gold' : 'bg-ruby',
        )}
      >
        <Text variant="small" className="font-pixel-bold text-night-950 text-xs">
          {alert ? '!' : String(count)}
        </Text>
      </View>
    </Animated.View>
  );
}
