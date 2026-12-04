import type { ActivityResult as ActivityResultDto } from '@runmon/contracts';
import { ELEMENT_TYPES } from '@runmon/game-core';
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
import { commonMessages } from '@/shared/i18n/common';
import { gameVocabulary } from '@/shared/i18n/game';
import { useMessages } from '@/shared/i18n/messages';
import { ELEMENT_STYLE } from '@/shared/lib/element-style';
import {
  formatDateTime,
  formatDistance,
  formatDuration,
  formatNumber,
  formatPace,
} from '@/shared/lib/format';
import { runMessages } from '../i18n';
import { useActivity } from '../run-queries';

export function ActivityResult({ activityId }: { activityId: string }) {
  const { data, error, isPending, refetch } = useActivity(activityId);
  const t = useMessages(runMessages).result;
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
  return <ResultView result={data} />;
}

function Metric({ label, value }: { label: string; value: string }) {
  const common = useMessages(commonMessages);
  return (
    <View
      accessible
      accessibilityLabel={common.labelled(label, value)}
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
  const messages = useMessages(runMessages);
  const t = messages.result;
  const common = useMessages(commonMessages);
  const vocabulary = gameVocabulary();
  const statusMessages: Partial<Record<string, string>> = t.status;

  return (
    <View className="gap-5">
      <View className="gap-1">
        <Text variant="micro">{formatDateTime(activity.startedAt)}</Text>
        <Text variant="h1">{activity.kind === 'walk' ? t.walkDone : t.runDone}</Text>
      </View>

      {accepted ? null : (
        <Banner
          tone="error"
          message={statusMessages[activity.statusReason ?? ''] ?? t.notCounted}
        />
      )}

      {openDrops.length > 1 ? <Text variant="h4">{t.encounters(openDrops.length)}</Text> : null}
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
          accessibilityLabel={common.labelled(
            messages.distance,
            formatDistance(activity.distanceM),
          )}
        >
          {formatDistance(activity.distanceM)}
        </Text>
        <View className="flex-row flex-wrap gap-2">
          <Metric label={messages.duration} value={formatDuration(activity.durationS)} />
          <Metric
            label={messages.pace}
            value={formatPace(activity.durationS, activity.distanceM)}
          />
          <Metric label={messages.elevation} value={`${activity.elevationGainM} m`} />
        </View>
      </PixelFrame>

      {accepted ? (
        <PixelFrame variant="panel" ring="gold" raised contentClassName="gap-4 p-4">
          <Text variant="h4">{t.rewards}</Text>
          <View className="flex-row items-center gap-3">
            <GameIcon name="orb" size={48} />
            <Text variant="display" className="text-sky-light">
              {`+${formatNumber(activity.creditedXp)} XP`}
            </Text>
          </View>
          {activity.creditedXp < activity.distanceM ? (
            <Text variant="muted">{t.dailyCap}</Text>
          ) : null}
          {restBonus.xp > 0 ? (
            <Text variant="label" className="text-leaf">
              {t.restBonus(restBonus.days, formatNumber(restBonus.xp))}
            </Text>
          ) : null}

          {gains.map((gain) => {
            const speciesId = speciesOf(gain.creatureId);
            const name = speciesId ? speciesInfo(speciesId).name : t.creature;
            const levelUp = gain.levelAfter > gain.levelBefore;
            return (
              <PixelFrame
                key={gain.creatureId}
                variant="tile"
                ring={levelUp ? 'gold' : 'none'}
                accessible
                accessibilityLabel={
                  levelUp
                    ? t.levelUpLabel(name, gain.levelBefore, gain.levelAfter)
                    : t.xpLabel(name, formatNumber(gain.xp))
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
                      ? t.levelUp(gain.levelBefore, gain.levelAfter)
                      : `+${formatNumber(gain.xp)} XP`}
                  </Text>
                </View>
                {levelUp ? <GameIcon name="crown" size={24} /> : null}
              </PixelFrame>
            );
          })}

          {gainedEssences.length > 0 || result.foulees > 0 ? (
            <View accessibilityLabel={t.resources} className="flex-row flex-wrap gap-2">
              {result.foulees > 0 ? (
                <ResourceChip
                  icon="coin"
                  value={`+${formatNumber(result.foulees)}`}
                  label={t.foulees(formatNumber(result.foulees))}
                />
              ) : null}
              {gainedEssences.map((type) => (
                <ResourceChip
                  key={type}
                  icon={ELEMENT_STYLE[type].icon}
                  value={`+${formatNumber(essences[type] ?? 0)}`}
                  label={t.essences(formatNumber(essences[type] ?? 0), vocabulary.elements[type])}
                />
              ))}
            </View>
          ) : null}

          <View className="flex-row flex-wrap gap-2">
            {activity.categories.map((type) => (
              <Pill key={type} label={typeLabel(type)} />
            ))}
            {activity.terrain.map((tag) => (
              <Pill key={tag} label={vocabulary.terrains[tag]} />
            ))}
            {activity.source === 'gpx' ? <Pill label={t.gpx} /> : null}
            {activity.source === 'strava' ? <Pill label={t.strava} /> : null}
            {activity.weather ? (
              <Pill
                label={`${t.weather[activity.weather.condition]} · ${Math.round(activity.weather.temperatureC)} °C`}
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
        <Text>{t.backToCamp}</Text>
      </Button>
    </View>
  );
}
