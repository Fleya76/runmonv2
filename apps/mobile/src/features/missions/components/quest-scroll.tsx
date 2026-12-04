import { Pressable, View } from 'react-native';
import { Banner } from '@/shared/components/banner';
import { GameIcon } from '@/shared/components/game-icon';
import { PixelFrame } from '@/shared/components/pixel-frame';
import { ProgressBar } from '@/shared/components/progress-bar';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { useMessages } from '@/shared/i18n/messages';
import { describeApiError } from '@/shared/lib/form-errors';
import { formatNumber } from '@/shared/lib/format';
import { cn } from '@/shared/lib/utils';
import { missionMessages } from '../i18n';

/**
 * Quête en parchemin (docs/design/direction-artistique.md § 4.5) : titre, barre à
 * crans, récompenses en icônes. Terminée, elle s'illumine et se réclame ; reçue,
 * elle s'efface.
 */
export function QuestScroll({
  title,
  value,
  progressText,
  reward,
  completed,
  claimed,
  note,
  claim,
  reroll,
}: {
  title: string;
  /** Entre 0 et 1. */
  value: number;
  progressText: string;
  reward: { foulees: number; xp?: number };
  completed: boolean;
  claimed: boolean;
  note?: string | null;
  claim: { onPress: () => void; pending: boolean; error: unknown };
  reroll?: { label: string; onPress: () => void; pending: boolean; error: unknown } | null;
}) {
  const t = useMessages(missionMessages);
  const ready = completed && !claimed;
  const error = claim.error ?? reroll?.error ?? null;
  const rewardLabel = [
    t.foulees(formatNumber(reward.foulees)),
    reward.xp ? `${formatNumber(reward.xp)} XP` : null,
  ]
    .filter(Boolean)
    .join(t.and);

  return (
    <PixelFrame
      variant="paper"
      ring={ready ? 'gold' : 'none'}
      raised={!claimed}
      className={claimed ? 'opacity-60' : undefined}
      contentClassName={cn('gap-2 px-3 py-3', ready && 'bg-gold-light')}
    >
      <View className="flex-row items-start gap-2">
        <GameIcon name={claimed ? 'crystal' : 'scroll'} size={24} />
        <Text className="font-pixel text-ink flex-1 text-base">{title}</Text>
        {reroll && !completed ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={reroll.label}
            accessibilityState={{ busy: reroll.pending, disabled: reroll.pending }}
            disabled={reroll.pending}
            onPress={reroll.onPress}
            className={cn('-m-2.5 p-2.5 active:opacity-60', reroll.pending && 'opacity-50')}
          >
            <GameIcon name="dice" size={24} />
          </Pressable>
        ) : null}
      </View>
      <ProgressBar tone="reward" value={value} label={t.progress(progressText)} />
      <View className="flex-row items-center justify-between gap-2">
        <Text className="text-ink text-sm">{progressText}</Text>
        <View
          accessible
          accessibilityLabel={t.rewardLabel(rewardLabel)}
          className="flex-row items-center gap-1"
        >
          <GameIcon name="coin" size={24} />
          <Text className="font-pixel text-ink text-base">{formatNumber(reward.foulees)}</Text>
          {reward.xp ? (
            <>
              <GameIcon name="orb" size={24} />
              <Text className="font-pixel text-ink text-base">{`${formatNumber(reward.xp)} XP`}</Text>
            </>
          ) : null}
        </View>
      </View>
      {note ? <Text className="text-ink text-sm opacity-70">{note}</Text> : null}
      {error ? <Banner tone="error" message={describeApiError(error)} /> : null}
      {claimed ? (
        // Encre, pas `leaf-dark` : le parchemin estompé ferait tomber le vert sous 4,5:1.
        <Text className="font-pixel text-ink text-sm">{t.received(rewardLabel)}</Text>
      ) : ready ? (
        <Button variant="reward" pending={claim.pending} onPress={claim.onPress}>
          <Text>{t.claim}</Text>
        </Button>
      ) : null}
    </PixelFrame>
  );
}

/** Piste à jalons vers un coffre : un cran par mission terminée. */
export function MilestoneTrack({ done, needed }: { done: number; needed: number }) {
  const t = useMessages(missionMessages);
  return (
    <View
      accessible
      accessibilityLabel={t.milestones(Math.min(done, needed), needed)}
      className="flex-row items-center gap-2"
    >
      {Array.from({ length: needed }, (_, index) => (
        <View
          key={index}
          className={cn(
            'border-night-950 h-4 flex-1 border-2',
            index < done ? 'bg-gold' : 'bg-night-900',
          )}
        />
      ))}
      <GameIcon name="chest" size={36} />
    </View>
  );
}
