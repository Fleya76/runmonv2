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
import { CampBackdrop } from '@/shared/components/camp-backdrop';
import { PixelFrame } from '@/shared/components/pixel-frame';
import { Text } from '@/shared/components/ui/text';
import { useMessages } from '@/shared/i18n/messages';
import { useStepBob } from '@/shared/lib/use-step-bob';
import { cn } from '@/shared/lib/utils';
import type { CampMessage, DayPhase } from '../camp-text';
import { campMessages } from '../i18n';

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
  const t = useMessages(campMessages);
  const idle = useStepBob();
  const hop = useSharedValue(0);

  const creatureMotion = useAnimatedStyle(() => ({
    transform: [{ translateY: idle.get() + hop.get() }],
  }));

  const pressCreature = () => {
    if (!reduceMotion) {
      hop.set(withSequence(withTiming(-16, { duration: 120 }), withTiming(0, { duration: 120 })));
    }
    onCreaturePress();
  };

  const bubble = (
    <PixelFrame variant="paper" raised contentClassName="gap-1 px-3 py-2">
      <Text className="font-pixel text-ink text-base">{message.text}</Text>
      {message.hint ? (
        <Text variant="micro" className="text-bark">
          {message.hint}
        </Text>
      ) : null}
    </PixelFrame>
  );

  return (
    <CampBackdrop phase={phase} className={compact ? 'h-72' : 'h-96'}>
      {wildSpeciesId ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t.scene.wild}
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
            accessibilityHint={t.scene.openSheet}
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
    </CampBackdrop>
  );
}
