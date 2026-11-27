import type { WeeklyMission, WeeklyMissions as WeeklyMissionsDto } from '@runmon/contracts';
import { View } from 'react-native';
import { Banner } from '@/shared/components/banner';
import { PixelFrame } from '@/shared/components/pixel-frame';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { describeApiError } from '@/shared/lib/form-errors';
import { chestText, runFirst, weeklyProgressText } from '../mission-text';
import { useClaimWeeklyChest, useClaimWeeklyMission } from '../missions-queries';
import { MilestoneTrack, QuestScroll } from './quest-scroll';

function WeeklyCard({ mission }: { mission: WeeklyMission }) {
  const claim = useClaimWeeklyMission();
  return (
    <QuestScroll
      title={mission.title}
      value={mission.target > 0 ? mission.progress / mission.target : 0}
      progressText={weeklyProgressText(mission)}
      reward={{ foulees: mission.foulees }}
      completed={mission.completed}
      claimed={mission.claimed}
      claim={{
        onPress: () => claim.mutate(mission.slot),
        pending: claim.isPending,
        error: claim.error,
      }}
    />
  );
}

/** Missions de la semaine et leur coffre, qui s'ouvre à 3 missions sur 4. */
export function WeeklyMissions({ weekly }: { weekly: WeeklyMissionsDto }) {
  const chest = useClaimWeeklyChest();
  const ready = weekly.chest.ready && !weekly.chest.claimed;
  return (
    <View className="gap-3">
      <Text variant="h4" role="heading">
        Quêtes de la semaine
      </Text>
      <PixelFrame
        variant="panel"
        ring={ready ? 'gold' : 'none'}
        raised
        contentClassName="gap-3 p-4"
      >
        <Text variant="label" className="text-paper">
          Coffre de la semaine
        </Text>
        <MilestoneTrack done={weekly.chest.completed} needed={weekly.chest.needed} />
        <Text variant="muted">{chestText(weekly.chest)}</Text>
        {chest.error ? <Banner tone="error" message={describeApiError(chest.error)} /> : null}
        {ready ? (
          <Button
            variant="reward"
            size="lg"
            pending={chest.isPending}
            onPress={() => chest.mutate()}
          >
            <Text>{`Ouvrir le coffre (+${weekly.chest.foulees} Foulées)`}</Text>
          </Button>
        ) : null}
      </PixelFrame>
      {runFirst(weekly.items).map((mission) => (
        <WeeklyCard key={mission.slot} mission={mission} />
      ))}
    </View>
  );
}
