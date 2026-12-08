import type { Creature, ElementTypeDto } from '@runmon/contracts';
import { findSpecies, RULES, STAT_KEYS } from '@runmon/game-core';
import * as Crypto from 'expo-crypto';
import { useRef, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { useBuyEssences, usePlayer } from '@/features/player';
import { Banner } from '@/shared/components/banner';
import { CreatureAvatar } from '@/shared/components/creature-avatar';
import { GameIcon } from '@/shared/components/game-icon';
import { Pill } from '@/shared/components/pill';
import { PixelFrame } from '@/shared/components/pixel-frame';
import { ProgressBar } from '@/shared/components/progress-bar';
import { QueryState } from '@/shared/components/query-state';
import { Badge } from '@/shared/components/badge';
import { TypeBadge } from '@/shared/components/type-badge';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { commonMessages } from '@/shared/i18n/common';
import { gameVocabulary, runConditionText } from '@/shared/i18n/game';
import { useMessages } from '@/shared/i18n/messages';
import { animalName } from '@/shared/i18n/species-texts';
import { ELEMENT_STYLE } from '@/shared/lib/element-style';
import { describeApiError } from '@/shared/lib/form-errors';
import { formatDistance, formatNumber } from '@/shared/lib/format';
import { RARITY_STYLE } from '@/shared/lib/rarity-style';
import { useStepBob } from '@/shared/lib/use-step-bob';
import { cn } from '@/shared/lib/utils';
import {
  useActivateCreature,
  useCreature,
  useEvolveCreature,
  useMoveCreature,
} from '../creatures-queries';
import { creatureMessages } from '../i18n';
import { speciesInfo } from '../species-info';
import { levelProgressValue } from './creature-card';
import { EvolutionSequence } from './evolution-sequence';

export function CreatureDetail({ creatureId }: { creatureId: string }) {
  const { data, error, isPending, refetch } = useCreature(creatureId);
  const t = useMessages(creatureMessages).detail;
  if (!data) {
    return (
      <QueryState
        isPending={isPending}
        error={error}
        onRetry={() => void refetch()}
        loadingLabel={t.loading}
      />
    );
  }
  return <CreatureView creature={data} />;
}

const TABS = ['stats', 'role', 'evolution'] as const;
type Tab = (typeof TABS)[number];

/** En-tête de fiche : la créature en grand, sur le fond de son type. */
function Hero({ creature }: { creature: Creature }) {
  const species = findSpecies(creature.speciesId);
  const bob = useStepBob();
  const motion = useAnimatedStyle(() => ({ transform: [{ translateY: bob.get() }] }));
  return (
    <PixelFrame
      variant="tile"
      ring={species ? RARITY_STYLE[species.rarity].ring : 'none'}
      raised
      contentClassName={cn(
        'h-64 items-center justify-end overflow-hidden pb-4',
        species ? ELEMENT_STYLE[species.type].shadeClass : 'bg-night-700',
      )}
    >
      {/* Rayons de fond en bandes, puis socle. */}
      <View className="bg-night-950/20 absolute bottom-0 left-0 right-0 h-16" />
      <View className="bg-night-950/40 absolute bottom-6 h-4 w-40" />
      <Animated.View style={motion}>
        <CreatureAvatar speciesId={creature.speciesId} size={192} />
      </Animated.View>
      {species ? (
        <View className="absolute left-2 top-2">
          <TypeBadge type={species.type} />
        </View>
      ) : null}
      {species ? (
        <View className="absolute right-2 top-2">
          <Pill
            label={gameVocabulary().rarities[species.rarity]}
            tone={RARITY_STYLE[species.rarity].tone}
          />
        </View>
      ) : null}
    </PixelFrame>
  );
}

function CreatureView({ creature }: { creature: Creature }) {
  const { name, species } = speciesInfo(creature.speciesId);
  const [tab, setTab] = useState<Tab>(creature.evolution.canEvolve ? 'evolution' : 'stats');
  const t = useMessages(creatureMessages).detail;

  return (
    <View className="gap-5">
      <Hero creature={creature} />

      <View className="gap-1">
        <View className="flex-row items-baseline justify-between gap-2">
          <Text variant="h1">{name}</Text>
          {creature.isActive ? <Pill label={t.active} tone="primary" /> : null}
        </View>
        {species ? <Text variant="muted">{animalName(species.animal)}</Text> : null}
      </View>

      <View className="gap-2">
        <View className="flex-row items-baseline justify-between">
          <Text variant="label" className="text-paper">
            {t.level(creature.level)}
          </Text>
          <Text variant="small" className="text-sky-light">
            {creature.xpForNextLevel > 0
              ? `${formatNumber(creature.xpIntoLevel)} / ${formatNumber(creature.xpForNextLevel)} XP`
              : t.maxLevel}
          </Text>
        </View>
        <ProgressBar tone="xp" value={levelProgressValue(creature)} label={t.levelProgress} />
        <Text variant="muted">{t.xpHint(formatDistance(creature.metrics.distanceM))}</Text>
      </View>

      <Actions creature={creature} />

      <View accessibilityRole="tablist" className="flex-row gap-2">
        {TABS.map((item) => {
          const selected = tab === item;
          // Évolution possible : la même pastille dorée que les raccourcis du Camp, pas un « ! » dans le texte.
          const ready = item === 'evolution' && creature.evolution.canEvolve;
          return (
            <Pressable
              key={item}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              accessibilityLabel={ready ? t.evolutionReady(t.tabs[item]) : undefined}
              onPress={() => setTab(item)}
              className="flex-1 active:opacity-80"
            >
              <PixelFrame
                variant="panel"
                ring={selected ? 'ember' : 'none'}
                contentClassName={cn(
                  'min-h-11 items-center justify-center',
                  selected && 'bg-night-600',
                )}
              >
                <Text variant="label" className={selected ? 'text-ember-light' : 'text-night-200'}>
                  {t.tabs[item]}
                </Text>
              </PixelFrame>
              {ready ? <Badge alert /> : null}
            </Pressable>
          );
        })}
      </View>

      {tab === 'stats' ? <Stats creature={creature} /> : null}
      {tab === 'role' ? <Role creature={creature} /> : null}
      {tab === 'evolution' ? <Evolution creature={creature} /> : null}
    </View>
  );
}

/** Stats en barres, relatives à la plus forte : on voit d'un coup d'œil le profil. */
function Stats({ creature }: { creature: Creature }) {
  const best = Math.max(1, ...STAT_KEYS.map((key) => creature.stats[key]));
  const t = useMessages(creatureMessages).detail;
  const stats = gameVocabulary().stats;
  const common = useMessages(commonMessages);
  return (
    <PixelFrame variant="panel" raised contentClassName="gap-4 p-4">
      {STAT_KEYS.map((key) => (
        <View key={key} className="gap-1">
          <View className="flex-row items-baseline justify-between gap-2">
            <Text variant="label" className="text-paper">
              {`${stats[key].short} · ${stats[key].name}`}
            </Text>
            <Text variant="number" className="text-paper">
              {creature.stats[key]}
            </Text>
          </View>
          <ProgressBar
            value={creature.stats[key] / best}
            label={common.labelled(stats[key].name, String(creature.stats[key]))}
          />
          <Text variant="muted">
            {creature.trainingPoints[key] > 0
              ? t.training(stats[key].fedBy, creature.trainingPoints[key])
              : stats[key].fedBy}
          </Text>
        </View>
      ))}
    </PixelFrame>
  );
}

function Role({ creature }: { creature: Creature }) {
  const t = useMessages(creatureMessages).detail;
  const { roles, specialties } = gameVocabulary();
  return (
    <PixelFrame variant="panel" raised contentClassName="gap-3 p-4">
      <Text variant="h4">{roles[creature.role].name}</Text>
      <Text>{roles[creature.role].passive}</Text>
      <Text variant="muted">
        {creature.specialty
          ? t.specialty(
              specialties[creature.specialty].name,
              specialties[creature.specialty].earnedBy,
            )
          : t.noSpecialty}
      </Text>
    </PixelFrame>
  );
}

/**
 * Essences manquantes achetées avec des Foulées (boutique, règles v6) : la
 * monnaie gagnée en jouant débloque une évolution que le climat ou le milieu
 * empêcheraient sinon.
 */
function BuyMissingEssences({
  type,
  missing,
  foulees,
}: {
  type: ElementTypeDto;
  missing: number;
  foulees: number;
}) {
  const buy = useBuyEssences();
  // Même identifiant pour une nouvelle tentative après un échec : un seul débit.
  const clientId = useRef(Crypto.randomUUID());
  const price = missing * RULES.foulees.essencePrice;
  const affordable = foulees >= price;
  const t = useMessages(creatureMessages).detail;
  const common = useMessages(commonMessages);
  const label = t.essences(missing, gameVocabulary().elements[type]);

  const confirm = () =>
    Alert.alert(t.buyTitle(label), t.buyBody(formatNumber(price)), [
      { text: common.cancel, style: 'cancel' },
      {
        text: t.buy,
        onPress: () =>
          buy.mutate(
            { clientId: clientId.current, type, amount: missing },
            {
              onSuccess: () => {
                clientId.current = Crypto.randomUUID();
              },
            },
          ),
      },
    ]);

  return (
    <View className="gap-2">
      {buy.isError ? <Banner tone="error" message={describeApiError(buy.error)} /> : null}
      <Button variant="secondary" disabled={!affordable} pending={buy.isPending} onPress={confirm}>
        <Text>{t.buyLabel(label, formatNumber(price))}</Text>
      </Button>
      {!affordable ? (
        <Text variant="muted">{t.missingFoulees(formatNumber(price - foulees))}</Text>
      ) : null}
    </View>
  );
}

function Evolution({ creature }: { creature: Creature }) {
  const evolve = useEvolveCreature(creature.id);
  const player = usePlayer();
  const t = useMessages(creatureMessages).detail;
  const elements = gameVocabulary().elements;
  const [sequence, setSequence] = useState<{ fromSpeciesId: string; toSpeciesId: string } | null>(
    null,
  );
  const { evolution } = creature;
  // Séquence plein écran à la réussite : elle reste montée même si la nouvelle forme est finale.
  const sequenceView = sequence ? (
    <EvolutionSequence {...sequence} onClose={() => setSequence(null)} />
  ) : null;
  if (!evolution.toSpeciesId || !evolution.condition) {
    return (
      <>
        {sequenceView}
        <PixelFrame variant="inset" contentClassName="p-4">
          <Text variant="muted">{t.finalStage}</Text>
        </PixelFrame>
      </>
    );
  }
  const toSpeciesId = evolution.toSpeciesId;
  const next = speciesInfo(toSpeciesId).name;
  // Les formes sont figées à l'appui : après la réponse, la fiche montre déjà la nouvelle.
  const evolveWith = (useEssences: boolean) => {
    const fromSpeciesId = creature.speciesId;
    evolve.mutate(
      { useEssences },
      { onSuccess: () => setSequence({ fromSpeciesId, toSpeciesId }) },
    );
  };
  const levelReached = evolution.level !== null && creature.level >= evolution.level;
  const cost = evolution.essenceCost;
  const balance = cost ? (player.data?.essences[cost.type] ?? 0) : 0;
  // Les Essences remplacent la condition de course, jamais le niveau (ADR 0013).
  const canPay = Boolean(cost) && levelReached && !evolution.canEvolve;

  return (
    <PixelFrame variant="panel" raised contentClassName="gap-4 p-4">
      <View className="flex-row items-center justify-center gap-3">
        <CreatureAvatar speciesId={creature.speciesId} size={64} />
        <GameIcon name="next" size={24} />
        {/* La forme suivante reste un mystère tant qu'elle n'est pas atteinte. */}
        <CreatureAvatar speciesId={evolution.toSpeciesId} size={64} silhouette />
      </View>
      <Text variant="h4" className="text-center">
        {t.evolutionTo(next)}
      </Text>

      <View className="gap-2">
        <Text variant="label" className={levelReached ? 'text-leaf' : 'text-paper'}>
          {levelReached
            ? t.levelReached(String(evolution.level ?? '?'))
            : t.levelCurrent(String(evolution.level ?? '?'), creature.level)}
        </Text>
        <Text>{runConditionText(evolution.condition)}</Text>
        <ProgressBar tone="reward" value={evolution.progress ?? 0} label={t.conditionProgress} />
        {cost && !evolution.canEvolve && balance < cost.amount ? (
          <BuyMissingEssences
            type={cost.type}
            missing={cost.amount - balance}
            foulees={player.data?.foulees ?? 0}
          />
        ) : null}
        {cost && !canPay ? (
          <Text variant="muted">{t.otherWay(cost.amount, elements[cost.type], balance)}</Text>
        ) : null}
      </View>

      {sequenceView}
      {evolve.isError ? <Banner tone="error" message={describeApiError(evolve.error)} /> : null}

      <Button
        variant="reward"
        size="lg"
        disabled={!evolution.canEvolve}
        pending={evolve.isPending && !evolve.variables.useEssences}
        onPress={() => evolveWith(false)}
      >
        <Text>{evolution.canEvolve ? t.evolve : t.notReady}</Text>
      </Button>

      {canPay && cost ? (
        <View className="gap-2">
          <Text variant="muted">{t.orSpend(cost.amount, elements[cost.type], balance)}</Text>
          <Button
            variant="secondary"
            disabled={balance < cost.amount}
            pending={evolve.isPending && evolve.variables.useEssences}
            onPress={() => evolveWith(true)}
          >
            <Text>{t.evolveFor(cost.amount)}</Text>
          </Button>
        </View>
      ) : null}
    </PixelFrame>
  );
}

function Actions({ creature }: { creature: Creature }) {
  const activate = useActivateCreature(creature.id);
  const move = useMoveCreature(creature.id);
  const error = activate.error ?? move.error;
  const t = useMessages(creatureMessages).detail;

  return (
    <View className="gap-3">
      {error ? <Banner tone="error" message={describeApiError(error)} /> : null}
      {creature.location === 'team' && !creature.isActive ? (
        <Button size="lg" pending={activate.isPending} onPress={() => activate.mutate(undefined)}>
          <Text>{t.makeActive}</Text>
        </Button>
      ) : null}
      {creature.isActive ? (
        <Text variant="muted">{t.activeHint(Math.round(RULES.teamShareFactor * 100))}</Text>
      ) : (
        <Button
          variant="secondary"
          pending={move.isPending}
          onPress={() => move.mutate(creature.location === 'team' ? 'reserve' : 'team')}
        >
          <Text>{creature.location === 'team' ? t.toReserve : t.toTeam}</Text>
        </Button>
      )}
    </View>
  );
}
