import type { BattleSide } from '@runmon/contracts';
import { STATUS_RULES } from '@runmon/game-core';
import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, {
  FadeInUp,
  FadeOut,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { CreatureAvatar, speciesInfo } from '@/features/creatures';
import { Pill } from '@/shared/components/pill';
import { Text } from '@/shared/components/ui/text';
import { cn } from '@/shared/lib/utils';
import type { EffectKind, FighterFrame } from '../battle-playback';

const STAGE_LABELS = { atk: 'ATQ', def: 'DEF', spd: 'VIT' } as const;

/** Sous ce seuil, la barre de PV passe en couleur d'alerte. */
const LOW_HP = 0.25;

/** Barre de PV : la largeur suit les PV en douceur (instantanée si animations réduites). */
function HpBar({ ratio, label }: { ratio: number; label: string }) {
  const reduceMotion = useReducedMotion();
  const width = useSharedValue(ratio);

  useEffect(() => {
    width.set(withTiming(ratio, { duration: reduceMotion ? 0 : 450 }));
  }, [ratio, reduceMotion, width]);

  const fill = useAnimatedStyle(() => ({ width: `${Math.max(0, width.get()) * 100}%` }));

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(ratio * 100) }}
      className="bg-muted h-3 overflow-hidden rounded-full"
    >
      <Animated.View style={[{ height: '100%' }, fill]}>
        <View
          className={cn(
            'h-full w-full rounded-full',
            ratio < LOW_HP ? 'bg-destructive' : 'bg-success',
          )}
        />
      </Animated.View>
    </View>
  );
}

export function FighterPanel({
  side,
  name,
  fighter,
  effectKind,
  effectKey,
  callout,
}: {
  side: BattleSide;
  name: string;
  fighter: FighterFrame;
  /** Effet à jouer ; `effectKey` change à chaque évènement pour rejouer le même effet. */
  effectKind: EffectKind | null;
  effectKey: number | null;
  callout: { text: string; key: number } | null;
}) {
  const reduceMotion = useReducedMotion();
  const offsetX = useSharedValue(0);
  const scale = useSharedValue(1);
  const opacity = useSharedValue(1);
  const knockedOut = fighter.hp <= 0;

  useEffect(() => {
    if (effectKind === null || effectKey === null || reduceMotion) return;
    const shake = (amplitude: number) =>
      withSequence(
        withTiming(-amplitude, { duration: 50 }),
        withRepeat(withTiming(amplitude, { duration: 80 }), 3, true),
        withTiming(0, { duration: 50 }),
      );
    const pulse = (to: number) =>
      withSequence(withTiming(to, { duration: 150 }), withTiming(1, { duration: 220 }));
    switch (effectKind) {
      case 'hit':
        offsetX.set(shake(8));
        break;
      case 'crit':
        offsetX.set(shake(14));
        scale.set(pulse(0.94));
        break;
      case 'dodge':
        offsetX.set(
          withSequence(
            withTiming(side === 'a' ? -32 : 32, { duration: 150 }),
            withTiming(0, { duration: 260 }),
          ),
        );
        break;
      case 'act':
        scale.set(pulse(1.03));
        break;
      case 'heal':
      case 'capture':
        scale.set(pulse(1.06));
        break;
      case 'ko':
        break;
    }
  }, [effectKind, effectKey, reduceMotion, side, offsetX, scale]);

  useEffect(() => {
    opacity.set(withTiming(knockedOut ? 0.45 : 1, { duration: reduceMotion ? 0 : 400 }));
  }, [knockedOut, reduceMotion, opacity]);

  const motion = useAnimatedStyle(() => ({
    opacity: opacity.get(),
    transform: [{ translateX: offsetX.get() }, { scale: scale.get() }],
  }));

  const { typeLabel } = speciesInfo(fighter.speciesId);
  const stages = (['atk', 'def', 'spd'] as const).filter((stat) => fighter.stages[stat] !== 0);

  return (
    <Animated.View style={motion}>
      <View
        accessible
        accessibilityLabel={`${name}, niveau ${fighter.level}, ${fighter.hp} PV sur ${fighter.maxHp}, Souffle ${fighter.breath} sur ${fighter.maxBreath}`}
        className={cn(
          'bg-card gap-3 rounded-xl border p-4',
          effectKind === 'act' ? 'border-primary' : 'border-border',
        )}
      >
        <View className="flex-row items-center gap-3">
          <CreatureAvatar speciesId={fighter.speciesId} />
          <View className="flex-1">
            <Text className="font-bold">{name}</Text>
            <Text variant="muted">{`Niv. ${fighter.level}${typeLabel ? ` · ${typeLabel}` : ''}`}</Text>
          </View>
          {callout ? (
            <Animated.View key={callout.key} entering={FadeInUp.duration(220)} exiting={FadeOut}>
              <Text
                importantForAccessibility="no"
                className={cn(
                  'text-lg font-bold',
                  callout.text.startsWith('−') || callout.text === 'K.O.'
                    ? 'text-destructive'
                    : 'text-success',
                )}
              >
                {callout.text}
              </Text>
            </Animated.View>
          ) : null}
        </View>
        <HpBar ratio={fighter.hp / fighter.maxHp} label={`PV de ${name}`} />
        <View className="flex-row items-center justify-between">
          <Text variant="muted">{`${fighter.hp} / ${fighter.maxHp} PV`}</Text>
          <BreathPips breath={fighter.breath} max={fighter.maxBreath} />
        </View>
        {fighter.status || stages.length > 0 ? (
          <View className="flex-row flex-wrap gap-2">
            {fighter.status ? (
              <Pill tone="primary" label={STATUS_RULES[fighter.status].label} />
            ) : null}
            {stages.map((stat) => (
              <Pill
                key={stat}
                label={`${STAGE_LABELS[stat]} ${fighter.stages[stat] > 0 ? '+' : ''}${fighter.stages[stat]}`}
              />
            ))}
          </View>
        ) : null}
      </View>
    </Animated.View>
  );
}

/** Souffle en pastilles : on voit d'un coup d'œil si un coup fort est possible. */
function BreathPips({ breath, max }: { breath: number; max: number }) {
  return (
    <View
      accessibilityLabel={`Souffle ${breath} sur ${max}`}
      className="flex-row items-center gap-1"
    >
      <Text variant="muted" className="mr-1">
        Souffle
      </Text>
      {Array.from({ length: max }, (_, index) => (
        <View
          key={index}
          className={cn('h-2.5 w-2.5 rounded-full', index < breath ? 'bg-primary' : 'bg-muted')}
        />
      ))}
    </View>
  );
}
