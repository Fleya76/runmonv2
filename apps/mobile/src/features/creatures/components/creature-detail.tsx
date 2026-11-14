import type { Creature } from '@runmon/contracts';
import {
  ELEMENT_LABELS,
  ROLE_LABELS,
  SPECIALTY_LABELS,
  STAT_KEYS,
  STAT_LABELS,
} from '@runmon/game-core';
import { View } from 'react-native';
import { usePlayer } from '@/features/player';
import { Banner } from '@/shared/components/banner';
import { Pill } from '@/shared/components/pill';
import { ProgressBar } from '@/shared/components/progress-bar';
import { QueryState } from '@/shared/components/query-state';
import { Button } from '@/shared/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/components/ui/card';
import { Text } from '@/shared/components/ui/text';
import { describeApiError } from '@/shared/lib/form-errors';
import { formatDistance, formatNumber } from '@/shared/lib/format';
import {
  useActivateCreature,
  useCreature,
  useEvolveCreature,
  useMoveCreature,
} from '../creatures-queries';
import { speciesInfo } from '../species-info';
import { CreatureAvatar, levelProgressValue } from './creature-card';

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

function CreatureView({ creature }: { creature: Creature }) {
  const { name, typeLabel, rarityLabel, species } = speciesInfo(creature.speciesId);
  return (
    <View className="gap-6">
      <View className="flex-row items-center gap-4">
        <CreatureAvatar speciesId={creature.speciesId} large />
        <View className="flex-1 gap-2">
          <Text variant="h1">{name}</Text>
          <View className="flex-row flex-wrap gap-2">
            {typeLabel ? <Pill label={typeLabel} /> : null}
            {rarityLabel ? <Pill label={rarityLabel} /> : null}
            {creature.isActive ? <Pill label="Active" tone="primary" /> : null}
          </View>
          {species ? <Text variant="muted">{species.animal}</Text> : null}
        </View>
      </View>

      <View className="gap-2">
        <View className="flex-row justify-between">
          <Text className="font-bold">{`Niveau ${creature.level}`}</Text>
          <Text variant="muted">
            {creature.xpForNextLevel > 0
              ? `${formatNumber(creature.xpIntoLevel)} / ${formatNumber(creature.xpForNextLevel)} XP`
              : 'Niveau maximal'}
          </Text>
        </View>
        <ProgressBar value={levelProgressValue(creature)} label="Progression du niveau" />
        <Text variant="muted">{`1 XP = 1 mètre couru · ${formatDistance(creature.metrics.distanceM)} parcourus en tant que créature active`}</Text>
      </View>

      <Card>
        <CardHeader>
          <CardTitle>Stats</CardTitle>
        </CardHeader>
        <CardContent className="gap-3">
          {STAT_KEYS.map((key) => (
            <View key={key} className="flex-row items-center justify-between">
              <View>
                <Text className="font-medium">{`${STAT_LABELS[key].short} · ${STAT_LABELS[key].name}`}</Text>
                <Text variant="muted">{STAT_LABELS[key].fedBy}</Text>
              </View>
              <View className="items-end">
                <Text className="text-lg font-bold">{creature.stats[key]}</Text>
                {creature.trainingPoints[key] > 0 ? (
                  <Text variant="muted">{`dont ${creature.trainingPoints[key]} d’entraînement`}</Text>
                ) : null}
              </View>
            </View>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{`Rôle : ${ROLE_LABELS[creature.role].name}`}</CardTitle>
        </CardHeader>
        <CardContent className="gap-2">
          <Text>{ROLE_LABELS[creature.role].passive}</Text>
          <Text variant="muted">
            {creature.specialty
              ? `Spécialité : ${SPECIALTY_LABELS[creature.specialty].name}, acquise par ${SPECIALTY_LABELS[creature.specialty].earnedBy}.`
              : 'Pas encore de spécialité : elle vient de ce que vos sorties entraînent le plus.'}
          </Text>
        </CardContent>
      </Card>

      <Evolution creature={creature} />
      <Actions creature={creature} />
    </View>
  );
}

function Evolution({ creature }: { creature: Creature }) {
  const evolve = useEvolveCreature(creature.id);
  const player = usePlayer();
  const { evolution } = creature;
  if (!evolution.toSpeciesId || !evolution.condition) {
    return <Text variant="muted">Stade final : cette créature n’évolue plus.</Text>;
  }
  const next = speciesInfo(evolution.toSpeciesId).name;
  const levelReached = evolution.level !== null && creature.level >= evolution.level;
  const cost = evolution.essenceCost;
  const balance = cost ? (player.data?.essences[cost.type] ?? 0) : 0;
  // Les Essences remplacent la condition de course, jamais le niveau (ADR 0013).
  const canPay = Boolean(cost) && levelReached && !evolution.canEvolve;

  return (
    <Card>
      <CardHeader>
        <CardTitle>{`Évolution : ${next}`}</CardTitle>
      </CardHeader>
      <CardContent className="gap-3">
        <Text>{`Niveau ${evolution.level ?? '?'} ${levelReached ? '✓' : `(actuel : ${creature.level})`}`}</Text>
        <Text>{evolution.condition.description}</Text>
        <ProgressBar
          value={evolution.progress ?? 0}
          label="Progression de la condition d’évolution"
        />
        {evolve.isError ? <Banner tone="error" message={describeApiError(evolve.error)} /> : null}
        {evolve.isSuccess ? <Banner tone="success" message={`${next} est né !`} /> : null}
        {canPay && cost ? (
          <View className="gap-2">
            <Text variant="muted">
              {`Ou dépensez ${cost.amount} Essences ${ELEMENT_LABELS[cost.type]} à la place de la condition de course (vous en avez ${balance}).`}
            </Text>
            <Button
              variant="outline"
              disabled={balance < cost.amount}
              pending={evolve.isPending && evolve.variables.useEssences}
              onPress={() => evolve.mutate({ useEssences: true })}
            >
              <Text>{`Évoluer pour ${cost.amount} Essences`}</Text>
            </Button>
          </View>
        ) : null}
        <Button
          disabled={!evolution.canEvolve}
          pending={evolve.isPending && !evolve.variables.useEssences}
          onPress={() => evolve.mutate({ useEssences: false })}
        >
          <Text>{evolution.canEvolve ? 'Faire évoluer' : 'Pas encore prête'}</Text>
        </Button>
      </CardContent>
    </Card>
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
        <Button pending={activate.isPending} onPress={() => activate.mutate(undefined)}>
          <Text>Rendre active</Text>
        </Button>
      ) : null}
      {creature.isActive ? (
        <Text variant="muted">
          La créature active reçoit toute l’XP de vos sorties ; le reste de l’équipe en partage 25
          %.
        </Text>
      ) : (
        <Button
          variant="outline"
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
