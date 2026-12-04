import type { Creature } from '@runmon/contracts';
import { findSpecies } from '@runmon/game-core';
import { type Href, useRouter } from 'expo-router';
import { useEffect } from 'react';
import { Alert, Pressable, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { CreatureAvatar } from '@/shared/components/creature-avatar';
import { GameIcon } from '@/shared/components/game-icon';
import { PixelFrame } from '@/shared/components/pixel-frame';
import { ProgressBar } from '@/shared/components/progress-bar';
import { TypeBadge } from '@/shared/components/type-badge';
import { Text } from '@/shared/components/ui/text';
import { commonMessages } from '@/shared/i18n/common';
import { gameVocabulary } from '@/shared/i18n/game';
import { pick, useMessages } from '@/shared/i18n/messages';
import { describeApiError } from '@/shared/lib/form-errors';
import { RARITY_STYLE } from '@/shared/lib/rarity-style';
import { useActivateCreature } from '../creatures-queries';
import { creatureMessages } from '../i18n';
import { speciesInfo } from '../species-info';

export function levelProgressValue(creature: Creature): number {
  return creature.xpForNextLevel > 0 ? creature.xpIntoLevel / creature.xpForNextLevel : 1;
}

function creatureHref(creature: Creature): Href {
  return { pathname: '/creature/[creatureId]', params: { creatureId: creature.id } };
}

function accessibleSummary(creature: Creature): string {
  const { name, typeLabel, rarityLabel } = speciesInfo(creature.speciesId);
  const t = pick(creatureMessages).card;
  return [
    name,
    t.level(creature.level),
    typeLabel,
    rarityLabel,
    creature.isActive ? t.active : null,
    creature.evolution.canEvolve ? t.canEvolve : null,
  ]
    .filter(Boolean)
    .join(', ');
}

/** Couronne de la créature active, posée sur le haut de sa tuile. */
function ActiveCrown() {
  return (
    <View pointerEvents="none" className="absolute -top-3 left-0 right-0 items-center">
      <GameIcon name="crown" size={24} />
    </View>
  );
}

/** Liseré doré qui pulse (2 images) autour d'une créature prête à évoluer. */
function EvolveGlow() {
  const reduceMotion = useReducedMotion();
  const opacity = useSharedValue(1);
  useEffect(() => {
    if (reduceMotion) return;
    opacity.set(
      withRepeat(
        withSequence(
          withTiming(0.2, { duration: 0 }),
          withTiming(0.2, { duration: 500 }),
          withTiming(1, { duration: 0 }),
          withTiming(1, { duration: 500 }),
        ),
        -1,
      ),
    );
  }, [reduceMotion, opacity]);
  const style = useAnimatedStyle(() => ({ opacity: opacity.get() }));
  return (
    <Animated.View
      pointerEvents="none"
      className="border-gold absolute -bottom-1 -left-1 -right-1 -top-1 border-2"
      style={style}
    />
  );
}

/**
 * Tuile de collection (docs/design/direction-artistique.md § 4.2) : sprite, cadre
 * de rareté, type, niveau. Toucher ouvre la fiche ; un appui long propose de la
 * rendre active sans l'ouvrir.
 */
export function CreatureTile({ creature }: { creature: Creature }) {
  const router = useRouter();
  const activate = useActivateCreature(creature.id);
  const species = findSpecies(creature.speciesId);
  const { name } = speciesInfo(creature.speciesId);
  const rarity = species ? RARITY_STYLE[species.rarity] : RARITY_STYLE.common;
  const t = useMessages(creatureMessages).card;
  const common = useMessages(commonMessages);

  const quickActions = () => {
    const canActivate = creature.location === 'team' && !creature.isActive;
    Alert.alert(name, t.levelTitle(creature.level), [
      ...(canActivate
        ? [
            {
              text: t.makeActive,
              // Hors de la fiche, pas de bandeau pour l'afficher : l'échec revient en alerte native.
              onPress: () =>
                activate.mutate(undefined, {
                  onError: (error) => Alert.alert(t.actionFailed, describeApiError(error)),
                }),
            },
          ]
        : []),
      { text: t.viewSheet, onPress: () => router.push(creatureHref(creature)) },
      { text: common.close, style: 'cancel' as const },
    ]);
  };

  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={accessibleSummary(creature)}
      accessibilityHint="Appui long : actions rapides"
      onPress={() => router.push(creatureHref(creature))}
      onLongPress={quickActions}
      className="flex-1 active:opacity-80"
    >
      <PixelFrame
        variant="tile"
        ring={creature.isActive ? 'ember' : rarity.ring}
        raised
        contentClassName="items-center gap-0.5 px-1 pb-2 pt-3"
      >
        <CreatureAvatar speciesId={creature.speciesId} size={64} />
        <Text variant="label" numberOfLines={1} className="text-paper text-sm">
          {name}
        </Text>
        <Text variant="micro">{t.lv(creature.level)}</Text>
        {species ? (
          <View className="absolute left-1 top-1">
            <TypeBadge type={species.type} compact />
          </View>
        ) : null}
      </PixelFrame>
      {creature.isActive ? <ActiveCrown /> : null}
      {creature.evolution.canEvolve ? <EvolveGlow /> : null}
    </Pressable>
  );
}

/** Emplacement d'équipe : la créature, ou une case creusée vide. */
export function TeamSlot({ creature }: { creature: Creature | undefined }) {
  const router = useRouter();
  const t = useMessages(creatureMessages).card;
  if (!creature) {
    return (
      <PixelFrame
        variant="inset"
        accessible
        accessibilityLabel={t.emptySlot}
        contentClassName="h-20 w-20 items-center justify-center"
      >
        <Text className="font-pixel text-night-600 text-2xl" aria-hidden>
          +
        </Text>
      </PixelFrame>
    );
  }
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={accessibleSummary(creature)}
      onPress={() => router.push(creatureHref(creature))}
      className="active:opacity-80"
    >
      <PixelFrame
        variant="panel"
        ring={creature.isActive ? 'ember' : 'none'}
        contentClassName="h-20 w-20 items-center justify-center"
      >
        <CreatureAvatar speciesId={creature.speciesId} size={64} />
      </PixelFrame>
      {creature.isActive ? <ActiveCrown /> : null}
      {creature.evolution.canEvolve ? <EvolveGlow /> : null}
    </Pressable>
  );
}

/** Ligne de créature (résultats, choix) : sprite, nom, niveau, type, progression. */
export function CreatureCard({ creature }: { creature: Creature }) {
  const router = useRouter();
  const t = useMessages(creatureMessages).card;
  const { name } = speciesInfo(creature.speciesId);
  const species = findSpecies(creature.speciesId);
  const rarity = species ? RARITY_STYLE[species.rarity] : RARITY_STYLE.common;
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={accessibleSummary(creature)}
      onPress={() => router.push(creatureHref(creature))}
      className="active:opacity-80"
    >
      <PixelFrame
        variant="panel"
        ring={creature.isActive ? 'ember' : rarity.ring}
        contentClassName="flex-row items-center gap-3 p-3"
      >
        <CreatureAvatar speciesId={creature.speciesId} size={64} />
        <View className="flex-1 gap-1.5">
          <View className="flex-row flex-wrap items-baseline gap-2">
            <Text variant="large" className="text-paper">
              {name}
            </Text>
            <Text variant="micro">{t.lv(creature.level)}</Text>
          </View>
          {species ? (
            <View className="flex-row flex-wrap gap-2">
              <TypeBadge type={species.type} />
              <Text variant="micro" className="self-center">
                {gameVocabulary().rarities[species.rarity]}
              </Text>
            </View>
          ) : null}
          <ProgressBar tone="xp" value={levelProgressValue(creature)} label={t.levelProgress} />
        </View>
      </PixelFrame>
    </Pressable>
  );
}
