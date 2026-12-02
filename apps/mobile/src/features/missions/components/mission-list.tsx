import type { Mission } from '@runmon/contracts';
import { useState } from 'react';
import { View } from 'react-native';
import { QueryState } from '@/shared/components/query-state';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { rewardHaptic } from '@/shared/lib/haptics';
import { missionProgressText, runFirst, splitDailyMissions } from '../mission-text';
import { useClaimMission, useMissions, useRerollMission } from '../missions-queries';
import { QuestScroll } from './quest-scroll';
import { WeeklyMissions } from './weekly-missions';

function MissionCard({
  mission,
  canReroll,
  isToday,
}: {
  mission: Mission;
  canReroll: boolean;
  isToday: boolean;
}) {
  const claim = useClaimMission();
  const reroll = useRerollMission();
  const ref = { day: mission.day, slot: mission.slot };

  return (
    <QuestScroll
      title={mission.title}
      value={mission.target > 0 ? mission.progress / mission.target : 0}
      progressText={missionProgressText(mission)}
      reward={mission.reward}
      completed={mission.completed}
      claimed={mission.claimed}
      note={isToday ? null : 'Mission d’hier : à réclamer aujourd’hui.'}
      claim={{
        onPress: () => claim.mutate(ref, { onSuccess: rewardHaptic }),
        pending: claim.isPending,
        error: claim.error,
      }}
      reroll={
        canReroll
          ? {
              label:
                mission.kind === 'run'
                  ? 'Remplacer par une mission sans sortie'
                  : 'Remplacer cette mission',
              onPress: () => reroll.mutate(ref),
              pending: reroll.isPending,
              error: reroll.error,
            }
          : null
      }
    />
  );
}

/** Missions du jour (accueil). Discret tant que le chargement n'a pas abouti. */
export function MissionList() {
  const { data, error, refetch } = useMissions();
  const [allShown, setAllShown] = useState(false);
  // Un rafraîchissement raté garde les quêtes déjà chargées ; sans elles, on propose de réessayer.
  if (!data && error) {
    return (
      <QueryState
        isPending={false}
        error={error}
        onRetry={() => void refetch()}
        loadingLabel="Chargement des quêtes"
      />
    );
  }
  if (!data || data.items.length === 0) return null;
  const today = data.items[0]?.day;
  // Celles du jour d'abord (celles d'hier attendent seulement d'être réclamées), course en tête.
  const missions = [
    ...runFirst(data.items.filter((mission) => mission.day === today)),
    ...data.items.filter((mission) => mission.day !== today),
  ];
  const { shown, folded } = splitDailyMissions(missions);
  const card = (mission: Mission) => (
    <MissionCard
      key={`${mission.day}-${mission.slot}`}
      mission={mission}
      isToday={mission.day === today}
      canReroll={data.rerollsLeft > 0 && mission.day === today}
    />
  );
  return (
    <View className="gap-3">
      <Text variant="h4" role="heading">
        Quêtes du jour
      </Text>
      <Text variant="muted">Un bonus, pas une obligation : rien n’est perdu si vous passez.</Text>
      {shown.map(card)}
      {allShown ? folded.map(card) : null}
      {folded.length > 0 ? (
        <Button
          variant="link"
          accessibilityState={{ expanded: allShown }}
          onPress={() => setAllShown((open) => !open)}
        >
          <Text>
            {allShown
              ? 'Replier'
              : `Voir ${folded.length > 1 ? `les ${folded.length} autres quêtes` : 'l’autre quête'}`}
          </Text>
        </Button>
      ) : null}
      <WeeklyMissions weekly={data.weekly} />
    </View>
  );
}
