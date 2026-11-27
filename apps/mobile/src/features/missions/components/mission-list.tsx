import type { Mission } from '@runmon/contracts';
import { View } from 'react-native';
import { Banner } from '@/shared/components/banner';
import { Text } from '@/shared/components/ui/text';
import { describeApiError } from '@/shared/lib/form-errors';
import { missionProgressText, runFirst } from '../mission-text';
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
      claim={{ onPress: () => claim.mutate(ref), pending: claim.isPending, error: claim.error }}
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
  const { data, error } = useMissions();
  if (error) return <Banner tone="error" message={describeApiError(error)} />;
  if (!data || data.items.length === 0) return null;
  const today = data.items[0]?.day;
  // Celles du jour d'abord (celles d'hier attendent seulement d'être réclamées), course en tête.
  const missions = [
    ...runFirst(data.items.filter((mission) => mission.day === today)),
    ...data.items.filter((mission) => mission.day !== today),
  ];
  return (
    <View className="gap-3">
      <Text variant="h4" role="heading">
        Quêtes du jour
      </Text>
      {missions.map((mission) => (
        <MissionCard
          key={`${mission.day}-${mission.slot}`}
          mission={mission}
          isToday={mission.day === today}
          canReroll={data.rerollsLeft > 0 && mission.day === today}
        />
      ))}
      <WeeklyMissions weekly={data.weekly} />
    </View>
  );
}
