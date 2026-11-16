import type { Mission } from '@runmon/contracts';
import { View } from 'react-native';
import { Banner } from '@/shared/components/banner';
import { ProgressBar } from '@/shared/components/progress-bar';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { describeApiError } from '@/shared/lib/form-errors';
import { missionProgressText, missionRewardText } from '../mission-text';
import { useClaimMission, useMissions, useRerollMission } from '../missions-queries';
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
  const error = claim.error ?? reroll.error;
  const ref = { day: mission.day, slot: mission.slot };

  return (
    <View className="bg-card border-border gap-2 rounded-xl border p-4">
      <Text className="font-medium">{mission.title}</Text>
      <ProgressBar
        value={mission.target > 0 ? mission.progress / mission.target : 0}
        label={`Avancement : ${missionProgressText(mission)}`}
      />
      <View className="flex-row items-center justify-between gap-2">
        <Text variant="muted">{missionProgressText(mission)}</Text>
        <Text variant="muted">{missionRewardText(mission)}</Text>
      </View>
      {isToday ? null : <Text variant="muted">Mission d’hier : à réclamer aujourd’hui.</Text>}
      {error ? <Banner tone="error" message={describeApiError(error)} /> : null}
      {mission.claimed ? (
        <Text className="text-success font-medium">Récompense reçue</Text>
      ) : mission.completed ? (
        <Button pending={claim.isPending} onPress={() => claim.mutate(ref)}>
          <Text>Réclamer la récompense</Text>
        </Button>
      ) : canReroll ? (
        <Button variant="ghost" pending={reroll.isPending} onPress={() => reroll.mutate(ref)}>
          <Text>
            {mission.kind === 'run' ? 'Remplacer par une mission sans sortie' : 'Remplacer'}
          </Text>
        </Button>
      ) : null}
    </View>
  );
}

/** Missions du jour (accueil). Discret tant que le chargement n'a pas abouti. */
export function MissionList() {
  const { data, error } = useMissions();
  if (error) return <Banner tone="error" message={describeApiError(error)} />;
  if (!data || data.items.length === 0) return null;
  const today = data.items[0]?.day;
  return (
    <View className="gap-3">
      <Text variant="large" role="heading">
        Missions du jour
      </Text>
      {data.items.map((mission) => (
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
