import type { LeagueProfile } from '@runmon/contracts';
import { LEAGUE_DIVISIONS, leagueDivision, RULES } from '@runmon/game-core';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Banner } from '@/shared/components/banner';
import { CreatureAvatar } from '@/shared/components/creature-avatar';
import { GameIcon } from '@/shared/components/game-icon';
import { PixelFrame } from '@/shared/components/pixel-frame';
import { ProgressBar } from '@/shared/components/progress-bar';
import { QueryState } from '@/shared/components/query-state';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { gameVocabulary } from '@/shared/i18n/game';
import { useMessages } from '@/shared/i18n/messages';
import { describeApiError } from '@/shared/lib/form-errors';
import { formatNumber } from '@/shared/lib/format';
import { leagueMessages } from '../i18n';
import { useDuels, useLeagueProfile, useStartDuel } from '../league-queries';
import { duelSummary, rankedLeftText, revengeText } from '../league-text';

/** Liseré du blason selon la division : du bronze au maître. */
const DIVISION_RING = {
  bronze: 'ember',
  silver: 'stone',
  gold: 'gold',
  platinum: 'sky',
  master: 'violet',
} as const;

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <PixelFrame variant="panel" className="flex-1" contentClassName="items-center gap-0.5 p-2">
      <Text variant="number" className="text-paper">
        {value}
      </Text>
      <Text variant="micro">{label}</Text>
    </PixelFrame>
  );
}

/** Blason de division : cote, et chemin vers la division suivante. */
function DivisionEmblem({ rating }: { rating: number }) {
  const t = useMessages(leagueMessages);
  const names = gameVocabulary().divisions;
  const division = leagueDivision(rating);
  const next = LEAGUE_DIVISIONS.find((item) => item.minRating > rating);
  const nextText = next ? t.nextAt(names[next.id], formatNumber(next.minRating)) : null;
  return (
    <PixelFrame
      variant="panel"
      ring={DIVISION_RING[division.id]}
      raised
      accessible
      accessibilityLabel={t.emblem(names[division.id], formatNumber(rating), nextText)}
      contentClassName="items-center gap-2 p-4"
    >
      <GameIcon name="sword" size={48} />
      <Text variant="micro">{t.division}</Text>
      <Text variant="display">{names[division.id]}</Text>
      <Text variant="number" className="text-gold">
        {t.rating(formatNumber(rating))}
      </Text>
      {next ? (
        <View className="w-full gap-1">
          <ProgressBar
            tone="reward"
            value={(rating - division.minRating) / (next.minRating - division.minRating)}
            label={t.towards(names[next.id])}
          />
          <Text variant="muted" className="text-center">
            {nextText}
          </Text>
        </View>
      ) : null}
    </PixelFrame>
  );
}

function PlayDuel({ profile }: { profile: LeagueProfile }) {
  const [rulesOpen, setRulesOpen] = useState(false);
  const router = useRouter();
  const start = useStartDuel();
  const t = useMessages(leagueMessages);
  const open = useDuels().data?.find((duel) => duel.role === 'attacker' && duel.result === null);

  const play = () =>
    start.mutate(
      {},
      {
        onSuccess: (duel) => {
          if (duel.battleId) {
            router.push({ pathname: '/battle/[battleId]', params: { battleId: duel.battleId } });
          }
        },
      },
    );

  return (
    <View className="gap-3">
      {start.error ? <Banner tone="error" message={describeApiError(start.error)} /> : null}
      <Button size="lg" pending={start.isPending} onPress={play}>
        <GameIcon name="sword" size={24} />
        <Text>{open ? t.resume : t.start}</Text>
      </Button>
      <Text variant="muted">{rankedLeftText(profile)}</Text>
      <Text variant="muted">{t.winReward(RULES.league.win.foulees, RULES.league.win.xp)}</Text>
      {/* L'équilibrage se lit à la demande : la décision (lancer ou non) n'en dépend pas. */}
      {rulesOpen ? <Text variant="muted">{t.rules(profile.level)}</Text> : null}
      <Button
        variant="link"
        accessibilityState={{ expanded: rulesOpen }}
        onPress={() => setRulesOpen((open) => !open)}
      >
        <Text>{rulesOpen ? t.hideRules : t.showRules}</Text>
      </Button>
    </View>
  );
}

export function LeaguePanel() {
  const { data, error, isPending, refetch } = useLeagueProfile();
  const t = useMessages(leagueMessages);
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
  return (
    <View className="gap-4">
      <DivisionEmblem rating={data.rating} />
      <View className="flex-row gap-3">
        <Stat label={t.wins} value={formatNumber(data.wins)} />
        <Stat label={t.losses} value={formatNumber(data.losses)} />
      </View>
      <PlayDuel profile={data} />
    </View>
  );
}

export function DuelHistory() {
  const router = useRouter();
  const { data, error, isPending, refetch } = useDuels();
  const revenge = useStartDuel();
  const t = useMessages(leagueMessages);
  if (!data) {
    return (
      <QueryState
        isPending={isPending}
        error={error}
        onRetry={() => void refetch()}
        loadingLabel={t.loadingDuels}
      />
    );
  }
  if (data.length === 0) {
    return (
      <PixelFrame variant="inset" contentClassName="items-center gap-2 p-6">
        <GameIcon name="sword" size={36} />
        <Text className="text-muted-foreground text-center">{t.noDuel}</Text>
      </PixelFrame>
    );
  }
  const now = new Date();
  const takeRevenge = (duelId: string) =>
    revenge.mutate(
      { revengeOf: duelId },
      {
        onSuccess: (started) => {
          if (started.battleId) {
            router.push({ pathname: '/battle/[battleId]', params: { battleId: started.battleId } });
          }
        },
      },
    );
  return (
    <View className="gap-3">
      {revenge.error ? <Banner tone="error" message={describeApiError(revenge.error)} /> : null}
      {data.map((duel) => {
        const battleId = duel.battleId;
        const revengeHint = revengeText(duel, now);
        return (
          <PixelFrame key={duel.id} variant="panel" contentClassName="gap-2 p-4">
            <View className="flex-row items-center gap-3">
              {duel.opponentCreature ? (
                <CreatureAvatar speciesId={duel.opponentCreature.speciesId} size={64} />
              ) : null}
              <Text className="flex-1">
                {duel.isRevenge ? t.revengePrefix(duelSummary(duel)) : duelSummary(duel)}
              </Text>
            </View>
            {revengeHint ? (
              <>
                <Text variant="muted">{revengeHint}</Text>
                <Button
                  disabled={revenge.isPending}
                  pending={revenge.isPending && revenge.variables.revengeOf === duel.id}
                  onPress={() => takeRevenge(duel.id)}
                >
                  <Text>{t.revenge(duel.opponentName)}</Text>
                </Button>
              </>
            ) : null}
            {battleId && duel.result !== null ? (
              <Button
                variant="secondary"
                onPress={() =>
                  router.push({ pathname: '/battle/[battleId]', params: { battleId } })
                }
              >
                <Text>{t.replay}</Text>
              </Button>
            ) : null}
          </PixelFrame>
        );
      })}
    </View>
  );
}
