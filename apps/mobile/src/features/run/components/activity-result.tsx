import type { ActivityResult as ActivityResultDto } from '@runmon/contracts';
import { ELEMENT_LABELS, ELEMENT_TYPES, TERRAIN_LABELS } from '@runmon/game-core';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { CreatureAvatar, speciesInfo, typeLabel, useCreatures } from '@/features/creatures';
import { DropCard, encounterReason, noEncounterHint } from '@/features/drops';
import { TerritoryOutcomeCard } from '@/features/territory';
import { Banner } from '@/shared/components/banner';
import { Pill } from '@/shared/components/pill';
import { QueryState } from '@/shared/components/query-state';
import { Button } from '@/shared/components/ui/button';
import { GameIcon } from '@/shared/components/game-icon';
import { PixelFrame } from '@/shared/components/pixel-frame';
import { ResourceChip } from '@/shared/components/resource-chip';
import { Text } from '@/shared/components/ui/text';
import { ELEMENT_STYLE } from '@/shared/lib/element-style';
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
    <View
      accessible
      accessibilityLabel={`${label} : ${value}`}
      className="min-w-20 flex-1 items-center gap-0.5"
    >
      <Text variant="number" className="text-paper" numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text variant="micro">{label}</Text>
    </View>
  );
}

/**
 * Résultat d'une sortie (docs/design/direction-artistique.md § 5) : d'abord les
 * rencontres à jouer, moment fort de la sortie, puis la distance, ce qu'elle a
 * rapporté (XP, niveaux, ressources) et le territoire.
 */
function ResultView({ result }: { result: ActivityResultDto }) {
  const router = useRouter();
  const { activity, gains, drops, restBonus, essences } = result;
  const gainedEssences = ELEMENT_TYPES.filter((type) => (essences[type] ?? 0) > 0);
  const creatures = useCreatures().data ?? [];
  const speciesOf = (creatureId: string) =>
    creatures.find((creature) => creature.id === creatureId)?.speciesId;
  const accepted = activity.status === 'accepted';
  const openDrops = drops.filter((d) => d.status === 'pending' || d.status === 'captured');
  const closedDrops = drops.filter((d) => d.status !== 'pending' && d.status !== 'captured');

  return (
    <View className="gap-5">
      <View className="gap-1">
        <Text variant="micro">{formatDateTime(activity.startedAt)}</Text>
        <Text variant="h1">{activity.kind === 'walk' ? 'Marche terminée' : 'Course terminée'}</Text>
      </View>

      {accepted ? null : (
        <Banner
          tone="error"
          message={
            STATUS_MESSAGES[activity.statusReason ?? ''] ?? 'Cette sortie n’a pas été comptée.'
          }
        />
      )}

      {openDrops.length > 1 ? <Text variant="h4">{`${openDrops.length} rencontres`}</Text> : null}
      {openDrops.map((drop) => (
        <DropCard
          key={drop.id}
          drop={drop}
          reveal
          reason={encounterReason(speciesInfo(drop.speciesId).species?.spawn, activity)}
        />
      ))}

      <PixelFrame variant="panel" raised contentClassName="items-center gap-4 px-3 py-5">
        <GameIcon name="shoe" size={48} />
        <Text
          variant="display"
          accessibilityLabel={`Distance : ${formatDistance(activity.distanceM)}`}
        >
          {formatDistance(activity.distanceM)}
        </Text>
        <View className="flex-row flex-wrap gap-2">
          <Metric label="Durée" value={formatDuration(activity.durationS)} />
          <Metric label="Allure" value={formatPace(activity.durationS, activity.distanceM)} />
          <Metric label="Dénivelé" value={`${activity.elevationGainM} m`} />
        </View>
      </PixelFrame>

      {accepted ? (
        <PixelFrame variant="panel" ring="gold" raised contentClassName="gap-4 p-4">
          <Text variant="h4">Récompenses</Text>
          <View className="flex-row items-center gap-3">
            <GameIcon name="orb" size={48} />
            <Text variant="display" className="text-sky-light">
              {`+${formatNumber(activity.creditedXp)} XP`}
            </Text>
          </View>
          {activity.creditedXp < activity.distanceM ? (
            <Text variant="muted">
              Plafond de 60 km par jour atteint : le surplus ne compte pas.
            </Text>
          ) : null}
          {restBonus.xp > 0 ? (
            <Text variant="label" className="text-leaf">
              {`Bonus de repos (${restBonus.days} ${restBonus.days > 1 ? 'jours' : 'jour'}) : +${formatNumber(restBonus.xp)} XP`}
            </Text>
          ) : null}

          {gains.map((gain) => {
            const speciesId = speciesOf(gain.creatureId);
            const name = speciesId ? speciesInfo(speciesId).name : 'Créature';
            const levelUp = gain.levelAfter > gain.levelBefore;
            return (
              <PixelFrame
                key={gain.creatureId}
                variant="tile"
                ring={levelUp ? 'gold' : 'none'}
                accessible
                accessibilityLabel={
                  levelUp
                    ? `${name} passe du niveau ${gain.levelBefore} au niveau ${gain.levelAfter}`
                    : `${name} gagne ${formatNumber(gain.xp)} XP`
                }
                contentClassName="flex-row items-center gap-3 pr-3"
              >
                {speciesId ? <CreatureAvatar speciesId={speciesId} size={64} /> : null}
                <View className="flex-1 gap-0.5">
                  <Text variant="label" className="text-paper">
                    {name}
                  </Text>
                  <Text variant="small" className={levelUp ? 'text-gold' : 'text-sky-light'}>
                    {levelUp
                      ? `Niveau ${gain.levelBefore} → ${gain.levelAfter} !`
                      : `+${formatNumber(gain.xp)} XP`}
                  </Text>
                </View>
                {levelUp ? <GameIcon name="crown" size={24} /> : null}
              </PixelFrame>
            );
          })}

          {gainedEssences.length > 0 || result.foulees > 0 ? (
            <View accessibilityLabel="Ressources gagnées" className="flex-row flex-wrap gap-2">
              {result.foulees > 0 ? (
                <ResourceChip
                  icon="coin"
                  value={`+${formatNumber(result.foulees)}`}
                  label={`+${formatNumber(result.foulees)} Foulées`}
                />
              ) : null}
              {gainedEssences.map((type) => (
                <ResourceChip
                  key={type}
                  icon={ELEMENT_STYLE[type].icon}
                  value={`+${formatNumber(essences[type] ?? 0)}`}
                  label={`+${formatNumber(essences[type] ?? 0)} Essences ${ELEMENT_LABELS[type]}`}
                />
              ))}
            </View>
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
        </PixelFrame>
      ) : null}

      <TerritoryOutcomeCard outcome={result.territory} />

      {closedDrops.map((drop) => (
        <DropCard key={drop.id} drop={drop} />
      ))}
      {accepted && drops.length === 0 ? (
        <Text variant="muted">{noEncounterHint(activity.distanceM, formatDistance)}</Text>
      ) : null}

      <Button variant="secondary" size="lg" onPress={() => router.dismissTo('/')}>
        <Text>Retour au Camp</Text>
      </Button>
    </View>
  );
}
