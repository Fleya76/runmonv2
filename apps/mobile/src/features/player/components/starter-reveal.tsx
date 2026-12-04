import { getSpecies, type StarterId } from '@runmon/game-core';
import { useEffect } from 'react';
import { AccessibilityInfo, useWindowDimensions, View } from 'react-native';
import Animated, {
  type SharedValue,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Banner } from '@/shared/components/banner';
import { CampBackdrop } from '@/shared/components/camp-backdrop';
import { CreatureAvatar } from '@/shared/components/creature-avatar';
import { PixelFrame } from '@/shared/components/pixel-frame';
import { TypeBadge } from '@/shared/components/type-badge';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { useMessages } from '@/shared/i18n/messages';
import { ELEMENT_STYLE } from '@/shared/lib/element-style';
import { describeApiError } from '@/shared/lib/form-errors';
import { useStepBob } from '@/shared/lib/use-step-bob';
import { cn } from '@/shared/lib/utils';
import { playerMessages } from '../i18n';
import { useEnterCamp } from '../player-queries';

/** Arrivée image par image, comme un sprite : jamais d'interpolation. */
const WALK_STEPS = 8;
const WALK_STEP_MS = 110;
const HOP_FRAMES = [-16, -32, -16, 0, -10, 0];
const HOP_FRAME_MS = 80;
const ARRIVAL_MS = WALK_STEPS * WALK_STEP_MS + HOP_FRAMES.length * HOP_FRAME_MS;

/** Étincelles autour du compagnon (en % de la scène, sous la plaque du titre), en deux groupes qui alternent. */
const SPARKS = [
  { left: 26, bottom: 52, group: 0 },
  { left: 70, bottom: 56, group: 0 },
  { left: 34, bottom: 28, group: 0 },
  { left: 20, bottom: 36, group: 1 },
  { left: 76, bottom: 38, group: 1 },
  { left: 60, bottom: 62, group: 1 },
] as const;

function Spark({
  left,
  bottom,
  group,
  phase,
  fillClass,
}: {
  left: number;
  bottom: number;
  group: 0 | 1;
  phase: SharedValue<number>;
  fillClass: string;
}) {
  const visible = useAnimatedStyle(() => ({
    // -1 : avant l'arrivée ; 2 : mouvement réduit, tout reste allumé.
    opacity: phase.get() === 2 || phase.get() === group ? 1 : 0,
  }));
  return (
    <Animated.View
      style={[{ left: `${left}%`, bottom: `${bottom}%` }, visible]}
      className={cn('absolute h-3 w-3', fillClass)}
    />
  );
}

/**
 * Le compagnon rejoint le joueur, au Camp : le moment fort de l'onboarding. Il
 * arrive en marchant, saute, puis scintille de la couleur de son type. Le camp ne
 * s'ouvre qu'à la demande du joueur, une fois le profil rechargé.
 */
export function StarterReveal({ id }: { id: StarterId }) {
  const species = getSpecies(id);
  const style = ELEMENT_STYLE[species.type];
  const enterCamp = useEnterCamp();
  const t = useMessages(playerMessages);
  const reduceMotion = useReducedMotion();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const bob = useStepBob();
  const walk = useSharedValue(reduceMotion ? 0 : -width * 0.6);
  const hop = useSharedValue(0);
  const sparks = useSharedValue(reduceMotion ? 2 : -1);

  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(t.reveal.joins(species.name));
  }, [species.name, t]);

  useEffect(() => {
    if (reduceMotion) return;
    const start = -width * 0.6;
    walk.set(
      withSequence(
        ...Array.from({ length: WALK_STEPS }, (_, step) =>
          withDelay(
            WALK_STEP_MS,
            withTiming(start - (start * (step + 1)) / WALK_STEPS, { duration: 0 }),
          ),
        ),
      ),
    );
    hop.set(
      withDelay(
        WALK_STEPS * WALK_STEP_MS,
        withSequence(
          ...HOP_FRAMES.map((y) => withDelay(HOP_FRAME_MS, withTiming(y, { duration: 0 }))),
        ),
      ),
    );
    sparks.set(
      withDelay(
        ARRIVAL_MS,
        withRepeat(
          withSequence(
            withTiming(0, { duration: 0 }),
            withDelay(300, withTiming(1, { duration: 0 })),
            withDelay(300, withTiming(0, { duration: 0 })),
          ),
          -1,
        ),
      ),
    );
  }, [reduceMotion, width, walk, hop, sparks]);

  const motion = useAnimatedStyle(() => ({
    transform: [{ translateX: walk.get() }, { translateY: bob.get() + hop.get() }],
  }));

  // Toute la hauteur visible : la scène au centre, l'action sous le pouce.
  const minHeight = height - insets.top - insets.bottom - 48;

  return (
    <View className="justify-between gap-6" style={{ minHeight }}>
      <View className="flex-1 justify-center gap-4">
        <PixelFrame variant="tile" raised contentClassName="overflow-hidden">
          <CampBackdrop phase="dusk" className="h-96">
            {SPARKS.map((spark) => (
              <Spark
                key={`${spark.left}-${spark.bottom}`}
                {...spark}
                phase={sparks}
                fillClass={style.fillClass}
              />
            ))}
            <View className="absolute left-3 right-3 top-3 items-start">
              <PixelFrame variant="paper" raised contentClassName="gap-2 px-3 py-2">
                <Text role="heading" className="font-pixel-bold text-ink text-xl">
                  {t.reveal.joins(species.name)}
                </Text>
                <TypeBadge type={species.type} />
              </PixelFrame>
            </View>
            <View className="absolute bottom-3 left-0 right-0 items-center">
              <View className="bg-night-950/40 absolute bottom-1 h-3 w-28 self-center" />
              <Animated.View style={motion}>
                <CreatureAvatar speciesId={id} size={192} />
              </Animated.View>
            </View>
          </CampBackdrop>
        </PixelFrame>
        <Text className="text-paper">{t.reveal.body(species.name)}</Text>
      </View>
      <View className="gap-3">
        {enterCamp.isError ? (
          <Banner tone="error" message={describeApiError(enterCamp.error)} />
        ) : null}
        <Button size="lg" pending={enterCamp.isPending} onPress={() => enterCamp.mutate()}>
          <Text>{t.enterCamp}</Text>
        </Button>
      </View>
    </View>
  );
}
