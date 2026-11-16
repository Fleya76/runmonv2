import type { ActivityResult as ActivityResultDto } from '@runmon/contracts';
import { ELEMENT_LABELS, ELEMENT_TYPES, TERRAIN_LABELS } from '@runmon/game-core';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { speciesInfo, typeLabel, useCreatures } from '@/features/creatures';
import { DropCard } from '@/features/drops';
import { TerritoryOutcomeCard } from '@/features/territory';
import { Banner } from '@/shared/components/banner';
import { Pill } from '@/shared/components/pill';
import { QueryState } from '@/shared/components/query-state';
import { Button } from '@/shared/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/components/ui/card';
import { Text } from '@/shared/components/ui/text';
import {
  formatDateTime,
  formatDistance,
  formatDuration,
  formatNumber,
  formatPace,
} from '@/shared/lib/format';
import { useActivity } from '../run-queries';

const WEATHER_LABELS = {
  clear: 'Ciel dégagé',
  cloudy: 'Nuageux',
  fog: 'Brouillard',
  rain: 'Pluie',
  snow: 'Neige',
  storm: 'Orage',
} as const;

const STATUS_MESSAGES: Partial<Record<string, string>> = {
  MOSTLY_TOO_FAST:
    'La plus grande partie du tracé dépasse 25 km/h : cette sortie ne compte pas pour le jeu.',
  TOO_FEW_POINTS: 'Le tracé ne contient pas assez de positions GPS pour être mesuré.',
  OVERLAPS_EXISTING_ACTIVITY:
    'Cette sortie recouvre une sortie déjà enregistrée : elle n’est comptée qu’une fois.',
};

export function ActivityResult({ activityId }: { activityId: string }) {
  const { data, error, isPending, refetch } = useActivity(activityId);
  if (!data) {
    return (
      <QueryState
        isPending={isPending}
        error={error}
        onRetry={() => void refetch()}
        loadingLabel="Chargement de la sortie"
      />
    );
  }
  return <ResultView result={data} />;
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <View className="min-w-24 flex-1 gap-1">
      <Text className="text-lg font-bold">{value}</Text>
      <Text variant="muted">{label}</Text>
    </View>
  );
}

function ResultView({ result }: { result: ActivityResultDto }) {
  const router = useRouter();
  const { activity, gains, drops, restBonus, essences } = result;
  const gainedEssences = ELEMENT_TYPES.filter((type) => (essences[type] ?? 0) > 0);
  const creatures = useCreatures().data ?? [];
  const speciesOf = (creatureId: string) =>
    creatures.find((creature) => creature.id === creatureId)?.speciesId;

  return (
    <View className="gap-6">
      <View className="gap-1">
        <Text variant="h1">{activity.kind === 'walk' ? 'Marche' : 'Course'}</Text>
        <Text variant="muted">{formatDateTime(activity.startedAt)}</Text>
      </View>

      {activity.status !== 'accepted' ? (
        <Banner
          tone="error"
          message={
            STATUS_MESSAGES[activity.statusReason ?? ''] ?? 'Cette sortie n’a pas été comptée.'
          }
        />
      ) : null}

      <View className="flex-row flex-wrap gap-4">
        <Metric label="Distance" value={formatDistance(activity.distanceM)} />
        <Metric label="Durée" value={formatDuration(activity.durationS)} />
        <Metric label="Allure" value={formatPace(activity.durationS, activity.distanceM)} />
        <Metric label="D+" value={`${activity.elevationGainM} m`} />
      </View>

      {activity.status === 'accepted' ? (
        <Card>
          <CardHeader>
            <CardTitle>{`+${formatNumber(activity.creditedXp)} XP`}</CardTitle>
          </CardHeader>
          <CardContent className="gap-4">
            {activity.creditedXp < activity.distanceM ? (
              <Text variant="muted">
                Plafond de 60 km par jour atteint : le surplus ne compte pas.
              </Text>
            ) : null}
            {restBonus.xp > 0 ? (
              <Text className="text-success font-medium">
                {`Bonus de repos (${restBonus.days} ${restBonus.days > 1 ? 'jours' : 'jour'}) : +${formatNumber(restBonus.xp)} XP`}
              </Text>
            ) : null}
            <View className="flex-row flex-wrap gap-2">
              {activity.categories.map((type) => (
                <Pill key={type} label={typeLabel(type)} />
              ))}
              {activity.terrain.map((tag) => (
                <Pill key={tag} label={TERRAIN_LABELS[tag]} />
              ))}
              {activity.source === 'gpx' ? <Pill label="Trace importée" /> : null}
              {activity.source === 'strava' ? <Pill label="Importée de Strava" /> : null}
              {activity.weather ? (
                <Pill
                  label={`${WEATHER_LABELS[activity.weather.condition]} · ${Math.round(activity.weather.temperatureC)} °C`}
                />
              ) : null}
            </View>
            {gains.map((gain) => {
              const speciesId = speciesOf(gain.creatureId);
              const name = speciesId ? speciesInfo(speciesId).name : 'Créature';
              const levelUp = gain.levelAfter > gain.levelBefore;
              return (
                <View key={gain.creatureId} className="flex-row items-center justify-between gap-3">
                  <Text className="flex-1 font-medium">{name}</Text>
                  <Text className={levelUp ? 'text-success font-bold' : 'text-muted-foreground'}>
                    {levelUp
                      ? `Niv. ${gain.levelBefore} → ${gain.levelAfter}`
                      : `+${formatNumber(gain.xp)} XP`}
                  </Text>
                </View>
              );
            })}
            {gainedEssences.length > 0 || result.foulees > 0 ? (
              <View accessibilityLabel="Ressources gagnées" className="flex-row flex-wrap gap-2">
                {result.foulees > 0 ? (
                  <Pill tone="primary" label={`+${formatNumber(result.foulees)} Foulées`} />
                ) : null}
                {gainedEssences.map((type) => (
                  <Pill
                    key={type}
                    tone="primary"
                    label={`+${formatNumber(essences[type] ?? 0)} Essences ${ELEMENT_LABELS[type]}`}
                  />
                ))}
              </View>
            ) : null}
          </CardContent>
        </Card>
      ) : null}

      <TerritoryOutcomeCard outcome={result.territory} />

      {drops.length > 1 ? (
        <Text variant="large" role="heading">{`${drops.length} rencontres`}</Text>
      ) : null}
      {drops.map((drop) => (
        <DropCard key={drop.id} drop={drop} />
      ))}

      <Button variant="outline" onPress={() => router.dismissTo('/')}>
        <Text>Retour à l’accueil</Text>
      </Button>
    </View>
  );
}
