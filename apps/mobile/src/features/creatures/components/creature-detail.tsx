import type { Creature, ElementTypeDto } from '@runmon/contracts';
import {
  ELEMENT_LABELS,
  findSpecies,
  RARITY_LABELS,
  ROLE_LABELS,
  RULES,
  SPECIALTY_LABELS,
  STAT_KEYS,
  STAT_LABELS,
} from '@runmon/game-core';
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
import { speciesInfo } from '../species-info';
import { levelProgressValue } from './creature-card';

export function CreatureDetail({ creatureId }: { creatureId: string }) {
  const { data, error, isPending, refetch } = useCreature(creatureId);
  if (!data) {
    return (
      <QueryState
        isPending={isPending}
        error={error}
        onRetry={() => void refetch()}
        loadingLabel="Chargement de la créature"
      />
    );
  }
  return <CreatureView creature={data} />;
}

const TABS = ['stats', 'role', 'evolution'] as const;
type Tab = (typeof TABS)[number];
const TAB_LABELS: Record<Tab, string> = { stats: 'Stats', role: 'Rôle', evolution: 'Évolution' };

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
          <Pill label={RARITY_LABELS[species.rarity]} tone={RARITY_STYLE[species.rarity].tone} />
        </View>
      ) : null}
    </PixelFrame>
  );
}

function CreatureView({ creature }: { creature: Creature }) {
  const { name, species } = speciesInfo(creature.speciesId);
  const [tab, setTab] = useState<Tab>(creature.evolution.canEvolve ? 'evolution' : 'stats');

  return (
    <View className="gap-5">
      <Hero creature={creature} />

      <View className="gap-1">
        <View className="flex-row items-baseline justify-between gap-2">
          <Text variant="h1">{name}</Text>
          {creature.isActive ? <Pill label="Active" tone="primary" /> : null}
        </View>
        {species ? <Text variant="muted">{species.animal}</Text> : null}
      </View>

      <View className="gap-2">
        <View className="flex-row items-baseline justify-between">
          <Text variant="label" className="text-paper">{`Niveau ${creature.level}`}</Text>
          <Text variant="small" className="text-sky-light">
            {creature.xpForNextLevel > 0
              ? `${formatNumber(creature.xpIntoLevel)} / ${formatNumber(creature.xpForNextLevel)} XP`
              : 'Niveau maximal'}
          </Text>
        </View>
        <ProgressBar tone="xp" value={levelProgressValue(creature)} label="Progression du niveau" />
        <Text variant="muted">{`1 XP = 1 mètre couru · ${formatDistance(creature.metrics.distanceM)} parcourus en tant que créature active`}</Text>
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
              accessibilityLabel={ready ? `${TAB_LABELS[item]}, évolution possible` : undefined}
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
                  {TAB_LABELS[item]}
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
  return (
    <PixelFrame variant="panel" raised contentClassName="gap-4 p-4">
      {STAT_KEYS.map((key) => (
        <View key={key} className="gap-1">
          <View className="flex-row items-baseline justify-between gap-2">
            <Text variant="label" className="text-paper">
              {`${STAT_LABELS[key].short} · ${STAT_LABELS[key].name}`}
            </Text>
            <Text variant="number" className="text-paper">
              {creature.stats[key]}
            </Text>
          </View>
          <ProgressBar
            value={creature.stats[key] / best}
            label={`${STAT_LABELS[key].name} : ${creature.stats[key]}`}
          />
          <Text variant="muted">
            {creature.trainingPoints[key] > 0
              ? `${STAT_LABELS[key].fedBy} · dont ${creature.trainingPoints[key]} d’entraînement`
              : STAT_LABELS[key].fedBy}
          </Text>
        </View>
      ))}
    </PixelFrame>
  );
}

function Role({ creature }: { creature: Creature }) {
  return (
    <PixelFrame variant="panel" raised contentClassName="gap-3 p-4">
      <Text variant="h4">{ROLE_LABELS[creature.role].name}</Text>
      <Text>{ROLE_LABELS[creature.role].passive}</Text>
      <Text variant="muted">
        {creature.specialty
          ? `Spécialité : ${SPECIALTY_LABELS[creature.specialty].name}, acquise par ${SPECIALTY_LABELS[creature.specialty].earnedBy}.`
          : 'Pas encore de spécialité : elle vient de ce que vos sorties entraînent le plus.'}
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
  const label = `${missing} Essences ${ELEMENT_LABELS[type]}`;

  const confirm = () =>
    Alert.alert(`Acheter ${label} ?`, `Pour ${formatNumber(price)} Foulées.`, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Acheter',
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
        <Text>{`Acheter ${label} (${formatNumber(price)} Foulées)`}</Text>
      </Button>
      {!affordable ? (
        <Text variant="muted">
          {`Il vous manque ${formatNumber(price - foulees)} Foulées : courses, duels et quêtes en rapportent.`}
        </Text>
      ) : null}
    </View>
  );
}

function Evolution({ creature }: { creature: Creature }) {
  const evolve = useEvolveCreature(creature.id);
  const player = usePlayer();
  const { evolution } = creature;
  if (!evolution.toSpeciesId || !evolution.condition) {
    return (
      <PixelFrame variant="inset" contentClassName="p-4">
        <Text variant="muted">Stade final : cette créature n’évolue plus.</Text>
      </PixelFrame>
    );
  }
  const next = speciesInfo(evolution.toSpeciesId).name;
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
      <Text variant="h4" className="text-center">{`Évolution : ${next}`}</Text>

      <View className="gap-2">
        <Text variant="label" className={levelReached ? 'text-leaf' : 'text-paper'}>
          {`Niveau ${evolution.level ?? '?'} ${levelReached ? 'atteint' : `(actuel : ${creature.level})`}`}
        </Text>
        <Text>{evolution.condition.description}</Text>
        <ProgressBar
          tone="reward"
          value={evolution.progress ?? 0}
          label="Progression de la condition d’évolution"
        />
        {cost && !evolution.canEvolve && balance < cost.amount ? (
          <BuyMissingEssences
            type={cost.type}
            missing={cost.amount - balance}
            foulees={player.data?.foulees ?? 0}
          />
        ) : null}
        {cost && !canPay ? (
          <Text variant="muted">
            {`Autre voie : ${cost.amount} Essences ${ELEMENT_LABELS[cost.type]} (vous en avez ${balance}). Chaque km couru avec une créature ${ELEMENT_LABELS[cost.type]} active en rapporte une.`}
          </Text>
        ) : null}
      </View>

      {evolve.isError ? <Banner tone="error" message={describeApiError(evolve.error)} /> : null}
      {evolve.isSuccess ? <Banner tone="success" message={`${next} est né !`} /> : null}

      <Button
        variant="reward"
        size="lg"
        disabled={!evolution.canEvolve}
        pending={evolve.isPending && !evolve.variables.useEssences}
        onPress={() => evolve.mutate({ useEssences: false })}
      >
        <Text>{evolution.canEvolve ? 'Faire évoluer' : 'Pas encore prête'}</Text>
      </Button>

      {canPay && cost ? (
        <View className="gap-2">
          <Text variant="muted">
            {`Ou dépensez ${cost.amount} Essences ${ELEMENT_LABELS[cost.type]} à la place de la condition de course (vous en avez ${balance}).`}
          </Text>
          <Button
            variant="secondary"
            disabled={balance < cost.amount}
            pending={evolve.isPending && evolve.variables.useEssences}
            onPress={() => evolve.mutate({ useEssences: true })}
          >
            <Text>{`Évoluer pour ${cost.amount} Essences`}</Text>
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

  return (
    <View className="gap-3">
      {error ? <Banner tone="error" message={describeApiError(error)} /> : null}
      {creature.location === 'team' && !creature.isActive ? (
        <Button size="lg" pending={activate.isPending} onPress={() => activate.mutate(undefined)}>
          <Text>Rendre active</Text>
        </Button>
      ) : null}
      {creature.isActive ? (
        <Text variant="muted">
          {`La créature active reçoit toute l’XP de vos sorties ; le reste de l’équipe en partage ${Math.round(RULES.teamShareFactor * 100)} %.`}
        </Text>
      ) : (
        <Button
          variant="secondary"
          pending={move.isPending}
          onPress={() => move.mutate(creature.location === 'team' ? 'reserve' : 'team')}
        >
          <Text>
            {creature.location === 'team' ? 'Envoyer en réserve' : 'Rappeler dans l’équipe'}
          </Text>
        </Button>
      )}
    </View>
  );
}
