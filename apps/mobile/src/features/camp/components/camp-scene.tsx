import { Pressable, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { CreatureAvatar } from '@/features/creatures';
import { Badge } from '@/shared/components/badge';
import { GameIcon } from '@/shared/components/game-icon';
import { PixelFrame } from '@/shared/components/pixel-frame';
import { Text } from '@/shared/components/ui/text';
import { useStepBob } from '@/shared/lib/use-step-bob';
import { cn } from '@/shared/lib/utils';
import type { CampMessage, DayPhase } from '../camp-text';

/** Ciel en bandes franches (pas de dégradé), du zénith à l'horizon. */
const SKY: Record<DayPhase, readonly string[]> = {
  dawn: [
    'bg-night-800',
    'bg-violet-dark',
    'bg-violet',
    'bg-ruby-light',
    'bg-ember-light',
    'bg-gold-light',
  ],
  day: ['bg-sky-dark', 'bg-sky', 'bg-sky', 'bg-sky-light', 'bg-sky-light', 'bg-paper'],
  dusk: ['bg-night-900', 'bg-night-800', 'bg-violet-dark', 'bg-ruby-dark', 'bg-ember', 'bg-gold'],
  night: [
    'bg-night-950',
    'bg-night-950',
    'bg-night-900',
    'bg-night-900',
    'bg-night-800',
    'bg-night-700',
  ],
};

const HILLS: Record<DayPhase, string> = {
  dawn: 'bg-violet-dark',
  day: 'bg-leaf-dark',
  dusk: 'bg-night-800',
  night: 'bg-night-900',
};

const GROUND: Record<DayPhase, string> = {
  dawn: 'bg-leaf-dark border-leaf',
  day: 'bg-leaf-dark border-leaf',
  dusk: 'bg-night-700 border-leaf-dark',
  night: 'bg-night-800 border-night-700',
};

/** Silhouette des collines, en paliers (hauteurs en dp). */
const HILL_STEPS = [28, 28, 44, 60, 60, 44, 36, 52, 72, 72, 48, 32];

/** Étoiles (position en % du ciel), visibles au crépuscule et la nuit. */
const STARS = [
  [8, 10],
  [22, 26],
  [38, 8],
  [55, 20],
  [70, 6],
  [84, 18],
  [92, 34],
  [46, 36],
] as const;

export function CampScene({
  phase,
  compact,
  activeSpeciesId,
  activeLabel,
  message,
  onBubblePress,
  onCreaturePress,
  wildSpeciesId,
  onWildPress,
}: {
  phase: DayPhase;
  /** Petit écran : scène et créature réduites. */
  compact: boolean;
  activeSpeciesId: string | null;
  activeLabel: string;
  message: CampMessage;
  onBubblePress: () => void;
  onCreaturePress: () => void;
  wildSpeciesId: string | null;
  onWildPress: () => void;
}) {
  const reduceMotion = useReducedMotion();
  const idle = useStepBob();
  const hop = useSharedValue(0);
  const flicker = useStepBob(1, 200);

  const creatureMotion = useAnimatedStyle(() => ({
    transform: [{ translateY: idle.get() + hop.get() }],
  }));
  const fireMotion = useAnimatedStyle(() => ({
    transform: [{ scaleX: flicker.get() < 0 ? -1 : 1 }],
  }));

  const pressCreature = () => {
    if (!reduceMotion) {
      hop.set(withSequence(withTiming(-16, { duration: 120 }), withTiming(0, { duration: 120 })));
    }
    onCreaturePress();
  };

  const starsVisible = phase === 'night' || phase === 'dusk';
  const bubble = (
    <PixelFrame variant="paper" raised contentClassName="gap-1 px-3 py-2">
      <Text className="font-pixel text-ink text-base">{message.text}</Text>
      {message.hint ? (
        <Text variant="micro" className="text-bark text-[10px]">
          {message.hint}
        </Text>
      ) : null}
    </PixelFrame>
  );

  return (
    <View className={cn('overflow-hidden', compact ? 'h-72' : 'h-96')}>
      <View className="absolute inset-0">
        {SKY[phase].map((band, index) => (
          <View key={index} className={cn('flex-1', band)} />
        ))}
      </View>
      {starsVisible
        ? STARS.map(([left, top]) => (
            <View
              key={`${left}-${top}`}
              className="bg-paper absolute h-0.5 w-0.5"
              style={{ left: `${left}%`, top: `${top}%` }}
            />
          ))
        : null}
      <View className="absolute bottom-20 left-0 right-0 flex-row items-end">
        {HILL_STEPS.map((height, index) => (
          <View key={index} className={cn('flex-1', HILLS[phase])} style={{ height }} />
        ))}
      </View>
      <View className={cn('absolute bottom-0 left-0 right-0 h-20 border-t-4', GROUND[phase])} />

      <View className="absolute bottom-6 right-6 items-center">
        <Animated.View style={fireMotion}>
          <GameIcon name="fire" size={36} />
        </Animated.View>
        <View className="bg-bark border-night-950 -mt-1 h-2 w-12 border-2" />
      </View>

      {wildSpeciesId ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Une créature sauvage vous a suivi : voir la rencontre"
          onPress={onWildPress}
          className="absolute bottom-6 left-4 active:opacity-80"
        >
          <CreatureAvatar speciesId={wildSpeciesId} size={64} silhouette />
          <Badge alert />
        </Pressable>
      ) : null}

      {activeSpeciesId ? (
        <View className="absolute bottom-3 left-0 right-0 items-center" pointerEvents="box-none">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={activeLabel}
            accessibilityHint="Ouvre sa fiche"
            onPress={pressCreature}
          >
            <View
              className={cn(
                'bg-night-950/40 absolute bottom-1 h-3 self-center',
                compact ? 'w-20' : 'w-28',
              )}
            />
            <Animated.View style={creatureMotion}>
              <CreatureAvatar speciesId={activeSpeciesId} size={compact ? 128 : 192} />
            </Animated.View>
          </Pressable>
        </View>
      ) : null}

      <View className="absolute left-4 right-16 top-4" accessibilityLiveRegion="polite">
        {message.target ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={message.text}
            accessibilityHint={message.hint ?? undefined}
            onPress={onBubblePress}
            className="active:opacity-80"
          >
            {bubble}
          </Pressable>
        ) : (
          bubble
        )}
      </View>
    </View>
  );
}
