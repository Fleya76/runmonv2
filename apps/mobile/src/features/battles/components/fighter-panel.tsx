import type { BattleSide } from '@runmon/contracts';
import { findSpecies } from '@runmon/game-core';
import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, {
  FadeOut,
  FadeOutUp,
  SlideInDown,
  useAnimatedStyle,
  useReducedMotion,
  withDelay,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { CreatureAvatar } from '@/features/creatures';
import { GameIcon } from '@/shared/components/game-icon';
import { Pill } from '@/shared/components/pill';
import { PixelFrame } from '@/shared/components/pixel-frame';
import { Text } from '@/shared/components/ui/text';
import { ELEMENT_STYLE } from '@/shared/lib/element-style';
import { pixelColors } from '@/shared/lib/theme';
import { useStepBob } from '@/shared/lib/use-step-bob';
import { gameVocabulary } from '@/shared/i18n/game';
import { useMessages } from '@/shared/i18n/messages';
import { cn } from '@/shared/lib/utils';
import { battleMessages } from '../i18n';
import type { Callout, CalloutTone, EffectKind, FighterFrame } from '../battle-playback';

const CALLOUT_OUTLINE = {
  textShadowColor: pixelColors.night950,
  textShadowOffset: { width: 2, height: 2 },
  textShadowRadius: 0,
};

/** Couleur et taille du chiffre flottant selon l'efficacité du coup (DA § 4.3). */
const CALLOUT_TONE: Record<CalloutTone, { color: string; size: string }> = {
  strong: { color: 'text-gold-light', size: 'text-3xl' },
  damage: { color: 'text-ruby-light', size: 'text-2xl' },
  weak: { color: 'text-night-200', size: 'text-xl' },
  ko: { color: 'text-ruby-light', size: 'text-2xl' },
  heal: { color: 'text-leaf-light', size: 'text-2xl' },
  info: { color: 'text-sky-light', size: 'text-xl' },
};

/** Gel avant l'impact d'un coup critique ou très efficace. */
const HIT_STOP_MS = 80;

/** Paliers de couleur des PV (vert, puis jaune, puis rouge qui clignote). */
const HP_WARN = 0.5;
const HP_LOW = 0.25;

/** Barre de PV : la largeur suit les PV en douceur (instantanée si animations réduites). */
function HpBar({ ratio, label }: { ratio: number; label: string }) {
  const reduceMotion = useReducedMotion();
  const width = useSharedValue(ratio);
  const blink = useSharedValue(1);
  const low = ratio > 0 && ratio < HP_LOW;

  useEffect(() => {
    width.set(withTiming(ratio, { duration: reduceMotion ? 0 : 450 }));
  }, [ratio, reduceMotion, width]);

  useEffect(() => {
    if (!low || reduceMotion) {
      blink.set(1);
      return;
    }
    blink.set(
      withRepeat(
        withSequence(
          withTiming(0.4, { duration: 0 }),
          withTiming(0.4, { duration: 400 }),
          withTiming(1, { duration: 0 }),
          withTiming(1, { duration: 400 }),
        ),
        -1,
      ),
    );
  }, [low, reduceMotion, blink]);

  const fill = useAnimatedStyle(() => ({
    width: `${Math.max(0, width.get()) * 100}%`,
    opacity: blink.get(),
  }));

  return (
    <PixelFrame
      variant="inset"
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(ratio * 100) }}
      contentClassName="h-3.5 overflow-hidden"
    >
      <Animated.View className="h-full" style={fill}>
        <View
          className={cn(
            'h-full w-full border-t-2',
            ratio < HP_LOW
              ? 'bg-ruby border-ruby-light'
              : ratio < HP_WARN
                ? 'bg-gold border-gold-light'
                : 'bg-leaf border-leaf-light',
          )}
        />
      </Animated.View>
    </PixelFrame>
  );
}

/** Souffle en losanges : on voit d'un coup d'œil si un coup fort est possible. */
export function BreathPips({ breath, max }: { breath: number; max: number }) {
  const t = useMessages(battleMessages).panel;
  return (
    <View accessibilityLabel={t.breath(breath, max)} className="flex-row gap-1.5 px-1">
      {Array.from({ length: max }, (_, index) => (
        <View
          key={index}
          className={cn(
            'border-night-950 h-2.5 w-2.5 rotate-45 border-2',
            index < breath ? 'bg-sky' : 'bg-night-700',
          )}
        />
      ))}
    </View>
  );
}

/**
 * Plaque d'un combattant (docs/design/direction-artistique.md § 4.3) : nom, niveau,
 * PV, Souffle et statuts, sur parchemin.
 */
export function FighterPlate({
  side,
  name,
  fighter,
}: {
  side: BattleSide;
  name: string;
  fighter: FighterFrame;
}) {
  const stages = (['atk', 'def', 'spd'] as const).filter((stat) => fighter.stages[stat] !== 0);
  const type = findSpecies(fighter.speciesId)?.type ?? null;
  const messages = useMessages(battleMessages);
  const t = messages.panel;
  const typeLabel = type ? gameVocabulary().elements[type] : null;
  return (
    <PixelFrame
      variant="paper"
      raised
      accessible
      accessibilityLabel={t.plate(
        side === 'a' ? t.you : t.opponent,
        name,
        typeLabel,
        fighter.level,
        t.hp(fighter.hp, fighter.maxHp),
        t.breath(fighter.breath, fighter.maxBreath),
      )}
      contentClassName="gap-1.5 px-2.5 pb-2 pt-1.5"
    >
      <View className="flex-row items-center gap-1.5">
        {type ? <GameIcon name={ELEMENT_STYLE[type].icon} size={12} /> : null}
        <Text numberOfLines={1} className="font-pixel-bold text-ink flex-1 text-base">
          {name}
        </Text>
        <Text variant="micro" className="text-ink">
          {t.lv(fighter.level)}
        </Text>
      </View>
      <HpBar ratio={fighter.maxHp > 0 ? fighter.hp / fighter.maxHp : 0} label={t.hpOf(name)} />
      <View className="flex-row items-center justify-between">
        <Text className="font-pixel text-ink text-sm">{`${fighter.hp} / ${fighter.maxHp}`}</Text>
        <BreathPips breath={fighter.breath} max={fighter.maxBreath} />
      </View>
      {fighter.status || stages.length > 0 ? (
        <View className="flex-row flex-wrap gap-1">
          {fighter.status ? (
            <Pill tone="danger" label={gameVocabulary().statuses[fighter.status]} />
          ) : null}
          {stages.map((stat) => (
            <Pill
              key={stat}
              tone={fighter.stages[stat] > 0 ? 'success' : 'muted'}
              label={`${messages.stats[stat]} ${fighter.stages[stat] > 0 ? '+' : ''}${fighter.stages[stat]}`}
            />
          ))}
        </View>
      ) : null}
    </PixelFrame>
  );
}

/**
 * Sprite d'un combattant dans l'arène, animé par les évènements du rejeu : élan,
 * secousse et clignotement quand il est touché, pas de côté, K.O. qui tombe et
 * s'efface. Le chiffre de l'évènement (« −12 ») s'envole au-dessus.
 */
export function FighterSprite({
  side,
  fighter,
  effectKind,
  effectKey,
  callout,
  rise = false,
}: {
  side: BattleSide;
  fighter: FighterFrame;
  /** Effet à jouer ; `effectKey` change à chaque évènement pour rejouer le même effet. */
  effectKind: EffectKind | null;
  effectKey: number | null;
  callout: (Pick<Callout, 'text' | 'tone' | 'label'> & { key: number }) | null;
  /** Fin de combat perdu : la créature K.O. se relève (pas de punition visuelle). */
  rise?: boolean;
}) {
  const reduceMotion = useReducedMotion();
  const bob = useStepBob(3, side === 'a' ? 500 : 600);
  const offsetX = useSharedValue(0);
  const offsetY = useSharedValue(0);
  const scale = useSharedValue(1);
  const opacity = useSharedValue(1);
  const knockedOut = fighter.hp <= 0 && !rise;
  // Le joueur attaque vers la droite, l'adversaire vers la gauche.
  const forward = side === 'a' ? 1 : -1;

  useEffect(() => {
    if (effectKind === null || effectKey === null || reduceMotion) return;
    const shake = (amplitude: number) =>
      withSequence(
        withTiming(-amplitude, { duration: 50 }),
        withRepeat(withTiming(amplitude, { duration: 70 }), 3, true),
        withTiming(0, { duration: 50 }),
      );
    const flash = (times: number) =>
      withRepeat(
        withSequence(
          withTiming(0.2, { duration: 0 }),
          withTiming(0.2, { duration: 70 }),
          withTiming(1, { duration: 0 }),
          withTiming(1, { duration: 70 }),
        ),
        times,
      );
    const pulse = (to: number) =>
      withSequence(withTiming(to, { duration: 150 }), withTiming(1, { duration: 220 }));
    switch (effectKind) {
      case 'act':
        offsetX.set(
          withSequence(
            withTiming(forward * 20, { duration: 120 }),
            withTiming(0, { duration: 200 }),
          ),
        );
        break;
      case 'hit':
        offsetX.set(shake(6));
        opacity.set(flash(2));
        break;
      case 'heavy':
        offsetX.set(withDelay(HIT_STOP_MS, shake(9)));
        opacity.set(withDelay(HIT_STOP_MS, flash(2)));
        break;
      case 'crit':
        offsetX.set(withDelay(HIT_STOP_MS, shake(12)));
        opacity.set(withDelay(HIT_STOP_MS, flash(3)));
        scale.set(withDelay(HIT_STOP_MS, pulse(0.92)));
        break;
      case 'dodge':
        offsetX.set(
          withSequence(
            withTiming(-forward * 28, { duration: 120 }),
            withTiming(0, { duration: 260 }),
          ),
        );
        break;
      case 'heal':
      case 'capture':
        scale.set(pulse(1.08));
        break;
      case 'ko':
        break;
    }
  }, [effectKind, effectKey, reduceMotion, forward, offsetX, opacity, scale]);

  useEffect(() => {
    const duration = reduceMotion ? 0 : 450;
    offsetY.set(withTiming(knockedOut ? 16 : 0, { duration }));
    opacity.set(withTiming(knockedOut ? 0.25 : 1, { duration }));
  }, [knockedOut, reduceMotion, offsetY, opacity]);

  const motion = useAnimatedStyle(() => ({
    opacity: opacity.get(),
    transform: [
      { translateX: offsetX.get() },
      { translateY: offsetY.get() + (knockedOut ? 0 : bob.get()) },
      { scale: scale.get() },
      // Les sprites regardent à droite : l'adversaire est retourné vers le joueur.
      { scaleX: side === 'b' ? -1 : 1 },
    ],
  }));

  return (
    <View importantForAccessibility="no-hide-descendants" className="items-center">
      <Animated.View style={motion}>
        <CreatureAvatar speciesId={fighter.speciesId} size={128} />
      </Animated.View>
      {callout ? (
        <Animated.View
          key={callout.key}
          entering={reduceMotion ? undefined : SlideInDown.duration(200)}
          exiting={reduceMotion ? FadeOut : FadeOutUp.duration(500)}
          className="absolute top-0 items-center"
        >
          {callout.label ? (
            <Text
              className={cn('font-pixel-bold text-sm uppercase', CALLOUT_TONE[callout.tone].color)}
              // Contour dur, lisible sur tous les décors (pas de classe pour l'ombre de texte).
              style={CALLOUT_OUTLINE}
            >
              {callout.label}
            </Text>
          ) : null}
          <Text
            className={cn(
              'font-pixel-bold',
              CALLOUT_TONE[callout.tone].color,
              CALLOUT_TONE[callout.tone].size,
            )}
            style={CALLOUT_OUTLINE}
          >
            {callout.text}
          </Text>
        </Animated.View>
      ) : null}
    </View>
  );
}
