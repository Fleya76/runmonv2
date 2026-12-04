import type { WeeklyMission, WeeklyMissions as WeeklyMissionsDto } from '@runmon/contracts';
import { useState } from 'react';
import { View } from 'react-native';
import { Banner } from '@/shared/components/banner';
import { PixelFrame } from '@/shared/components/pixel-frame';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { missionTitle } from '@/shared/i18n/game';
import { useMessages } from '@/shared/i18n/messages';
import { describeApiError } from '@/shared/lib/form-errors';
import { formatNumber } from '@/shared/lib/format';
import { rewardHaptic } from '@/shared/lib/haptics';
import { missionMessages } from '../i18n';
import { chestText, splitWeeklyMissions, weeklyProgressText } from '../mission-text';
import { useClaimWeeklyChest, useClaimWeeklyMission } from '../missions-queries';
import { MilestoneTrack, QuestScroll } from './quest-scroll';

function WeeklyCard({ mission }: { mission: WeeklyMission }) {
  const claim = useClaimWeeklyMission();
  return (
    <QuestScroll
      title={missionTitle(mission.missionId, mission.title)}
      value={mission.target > 0 ? mission.progress / mission.target : 0}
      progressText={weeklyProgressText(mission)}
      reward={{ foulees: mission.foulees }}
      completed={mission.completed}
      claimed={mission.claimed}
      claim={{
        onPress: () => claim.mutate(mission.slot, { onSuccess: rewardHaptic }),
        pending: claim.isPending,
        error: claim.error,
      }}
    />
  );
}

/**
 * Missions de la semaine sous leur coffre, qui s'ouvre à 3 missions sur 4 : seules
 * celles à réclamer sont dépliées, le reste à la demande.
 */
export function WeeklyMissions({ weekly }: { weekly: WeeklyMissionsDto }) {
  const chest = useClaimWeeklyChest();
  const [allShown, setAllShown] = useState(false);
  const t = useMessages(missionMessages);
  const ready = weekly.chest.ready && !weekly.chest.claimed;
  const { shown, folded } = splitWeeklyMissions(weekly.items);
  return (
    <View className="gap-3">
      <Text variant="h4" role="heading">
        {t.weekly}
      </Text>
      <PixelFrame
        variant="panel"
        ring={ready ? 'gold' : 'none'}
        raised
        contentClassName="gap-3 p-4"
      >
        <Text variant="label" className="text-paper">
          {t.weeklyChest}
        </Text>
        <MilestoneTrack done={weekly.chest.completed} needed={weekly.chest.needed} />
        <Text variant="muted">{chestText(weekly.chest)}</Text>
        {chest.error ? <Banner tone="error" message={describeApiError(chest.error)} /> : null}
        {ready ? (
          <Button
            variant="reward"
            size="lg"
            pending={chest.isPending}
            onPress={() => chest.mutate(undefined, { onSuccess: rewardHaptic })}
          >
            <Text>{t.openChest(formatNumber(weekly.chest.foulees))}</Text>
          </Button>
        ) : null}
      </PixelFrame>
      {shown.map((mission) => (
        <WeeklyCard key={mission.slot} mission={mission} />
      ))}
      {allShown
        ? folded.map((mission) => <WeeklyCard key={mission.slot} mission={mission} />)
        : null}
      {folded.length > 0 ? (
        <Button
          variant="link"
          accessibilityState={{ expanded: allShown }}
          onPress={() => setAllShown((open) => !open)}
        >
          <Text>{allShown ? t.fold : t.showWeekly(folded.length)}</Text>
        </Button>
      ) : null}
    </View>
  );
}
