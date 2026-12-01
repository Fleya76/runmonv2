import type { ReactNode } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { GameIcon } from '@/shared/components/game-icon';
import { useStepBob } from '@/shared/lib/use-step-bob';
import { cn } from '@/shared/lib/utils';

export type DayPhase = 'dawn' | 'day' | 'dusk' | 'night';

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

/**
 * Décor du Camp (docs/design/direction-artistique.md § 4.1) : ciel, collines, sol
 * et feu de camp. Partagé par le Camp, l'accueil et l'arrivée du premier compagnon,
 * pour que le joueur reconnaisse le lieu dès le premier écran. Les enfants sont
 * posés par-dessus, en position absolue.
 */
export function CampBackdrop({
  phase,
  className,
  fire = true,
  children,
}: {
  phase: DayPhase;
  /** Hauteur de la scène (`h-72`, `h-96`…). */
  className?: string;
  fire?: boolean;
  children?: ReactNode;
}) {
  const flicker = useStepBob(1, 200);
  const fireMotion = useAnimatedStyle(() => ({
    transform: [{ scaleX: flicker.get() < 0 ? -1 : 1 }],
  }));
  const starsVisible = phase === 'night' || phase === 'dusk';

  return (
    <View className={cn('overflow-hidden', className)}>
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
          <View
            key={index}
            // Chevauchement d'1 dp : pas de jointure visible entre deux paliers de largeur fractionnaire.
            className={cn('-mr-px flex-1', HILLS[phase])}
            style={{ height }}
          />
        ))}
      </View>
      <View className={cn('absolute bottom-0 left-0 right-0 h-20 border-t-4', GROUND[phase])} />
      {fire ? (
        <View className="absolute bottom-6 right-6 items-center">
          <Animated.View style={fireMotion}>
            <GameIcon name="fire" size={36} />
          </Animated.View>
          <View className="bg-bark border-night-950 -mt-1 h-2 w-12 border-2" />
        </View>
      ) : null}
      {children}
    </View>
  );
}
