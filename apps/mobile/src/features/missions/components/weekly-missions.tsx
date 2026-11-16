import type { WeeklyMission, WeeklyMissions as WeeklyMissionsDto } from '@runmon/contracts';
import { View } from 'react-native';
import { Banner } from '@/shared/components/banner';
import { ProgressBar } from '@/shared/components/progress-bar';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { describeApiError } from '@/shared/lib/form-errors';
import { chestText, weeklyProgressText } from '../mission-text';
import { useClaimWeeklyChest, useClaimWeeklyMission } from '../missions-queries';

function WeeklyCard({ mission }: { mission: WeeklyMission }) {
  const claim = useClaimWeeklyMission();
  return (
    <View className="bg-card border-border gap-2 rounded-xl border p-4">
      <Text className="font-medium">{mission.title}</Text>
      <ProgressBar
        value={mission.target > 0 ? mission.progress / mission.target : 0}
        label={`Avancement : ${weeklyProgressText(mission)}`}
      />
      <View className="flex-row items-center justify-between gap-2">
        <Text variant="muted">{weeklyProgressText(mission)}</Text>
        <Text variant="muted">{`+${mission.foulees} Foulées`}</Text>
      </View>
      {claim.error ? <Banner tone="error" message={describeApiError(claim.error)} /> : null}
      {mission.claimed ? (
        <Text className="text-success font-medium">Récompense reçue</Text>
      ) : mission.completed ? (
        <Button pending={claim.isPending} onPress={() => claim.mutate(mission.slot)}>
          <Text>Réclamer la récompense</Text>
        </Button>
      ) : null}
    </View>
  );
}

/** Missions de la semaine et leur coffre, qui s'ouvre à 3 missions sur 4. */
export function WeeklyMissions({ weekly }: { weekly: WeeklyMissionsDto }) {
  const chest = useClaimWeeklyChest();
  return (
    <View className="gap-3">
      <Text variant="large" role="heading">
        Missions de la semaine
      </Text>
      {weekly.items.map((mission) => (
        <WeeklyCard key={mission.slot} mission={mission} />
      ))}
      <View className="bg-card border-primary gap-2 rounded-xl border-2 p-4">
        <Text className="font-bold">Coffre de la semaine</Text>
        <Text>{chestText(weekly.chest)}</Text>
        {chest.error ? <Banner tone="error" message={describeApiError(chest.error)} /> : null}
        {weekly.chest.ready && !weekly.chest.claimed ? (
          <Button pending={chest.isPending} onPress={() => chest.mutate()}>
            <Text>{`Ouvrir le coffre (+${weekly.chest.foulees} Foulées)`}</Text>
          </Button>
        ) : null}
      </View>
    </View>
  );
}
