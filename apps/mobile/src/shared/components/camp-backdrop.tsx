import type { ReactNode } from 'react';
import { View, type ViewStyle } from 'react-native';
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

/** Collines lointaines : plus claires que les proches (perspective atmosphérique). */
const FAR_HILLS: Record<DayPhase, string> = {
  dawn: 'bg-violet',
  day: 'bg-leaf',
  dusk: 'bg-violet-dark',
  night: 'bg-night-800',
};

/** Sentier qui part vers l'horizon : la prochaine sortie, dans le décor. */
const TRAIL: Record<DayPhase, string> = {
  dawn: 'bg-paper-shade',
  day: 'bg-paper-shade',
  dusk: 'bg-bark',
  night: 'bg-night-700',
};

/** Silhouette des collines, en paliers (hauteurs en dp). */
const HILL_STEPS = [28, 28, 44, 60, 60, 44, 36, 52, 72, 72, 48, 32];
const FAR_HILL_STEPS = [56, 72, 88, 88, 76, 64, 64, 80, 96, 104, 104, 92, 76, 68, 80, 72];

/** Largeur du sentier (en % de la scène), de l'horizon vers le premier plan. */
const TRAIL_STEPS = [6, 10, 16, 24, 34];

/** Astre en rangées de 4 dp (largeurs en dp) : un disque crénelé, sans image. */
const DISC_ROWS = [12, 20, 24, 28, 28, 24, 20, 12];

/**
 * Soleil ou lune selon l'heure. À l'aube et au crépuscule, il est bas et passe
 * derrière les collines lointaines : la scène dit l'heure où l'on court.
 */
const CELESTIAL: Record<
  DayPhase,
  { color: string; position: Pick<ViewStyle, 'left' | 'right' | 'top' | 'bottom'> }
> = {
  // En haut, l'astre reste à droite de la bulle du Camp (posée jusqu'à 64 dp du bord).
  dawn: { color: 'bg-gold', position: { left: '18%', bottom: 160 } },
  day: { color: 'bg-gold-light', position: { right: 16, top: '10%' } },
  dusk: { color: 'bg-ember', position: { right: '20%', bottom: 150 } },
  night: { color: 'bg-paper', position: { right: 16, top: '10%' } },
};

/** Nuages en deux paliers, de jour et à l'aube. */
const CLOUDS = [
  [8, 14],
  [46, 26],
] as const;
const CLOUD_COLOR: Partial<Record<DayPhase, string>> = {
  dawn: 'bg-ember-light',
  day: 'bg-paper',
};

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
      {CLOUD_COLOR[phase]
        ? CLOUDS.map(([left, top]) => (
            <View
              key={`${left}-${top}`}
              className="absolute items-center"
              style={{ left: `${left}%`, top: `${top}%` }}
            >
              <View className={cn('h-2 w-8', CLOUD_COLOR[phase])} />
              <View className={cn('h-2 w-16', CLOUD_COLOR[phase])} />
            </View>
          ))
        : null}
      <View className="absolute items-center" style={CELESTIAL[phase].position}>
        {DISC_ROWS.map((width, index) => (
          <View key={index} className={cn('h-1', CELESTIAL[phase].color)} style={{ width }} />
        ))}
      </View>
      <View className="absolute bottom-20 left-0 right-0 flex-row items-end">
        {FAR_HILL_STEPS.map((height, index) => (
          <View key={index} className={cn('-mr-px flex-1', FAR_HILLS[phase])} style={{ height }} />
        ))}
      </View>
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
      <View className="absolute bottom-0 left-0 right-0 h-20 items-center">
        {TRAIL_STEPS.map((width, index) => (
          <View key={index} className={cn('h-4', TRAIL[phase])} style={{ width: `${width}%` }} />
        ))}
      </View>
      {fire && (phase === 'dusk' || phase === 'night') ? (
        <>
          {/* Flaque de lumière du feu, en deux paliers : un halo de décor (DA § 2.5). */}
          <View className="bg-ember/10 absolute bottom-3 right-0 h-10 w-24" />
          <View className="bg-ember/20 absolute bottom-4 right-4 h-6 w-16" />
        </>
      ) : null}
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
