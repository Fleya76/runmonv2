import type { LeagueProfile } from '@runmon/contracts';
import { leagueDivision, RULES } from '@runmon/game-core';
import { useRouter } from 'expo-router';
import { Swords } from 'lucide-react-native';
import { View } from 'react-native';
import { Banner } from '@/shared/components/banner';
import { QueryState } from '@/shared/components/query-state';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { describeApiError } from '@/shared/lib/form-errors';
import { formatNumber } from '@/shared/lib/format';
import { useColors } from '@/shared/lib/theme';
import { useDuels, useLeagueProfile, useStartDuel } from '../league-queries';
import { duelSummary, rankedLeftText } from '../league-text';

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View className="bg-card border-border flex-1 gap-1 rounded-lg border p-3">
      <Text className="text-lg font-bold">{value}</Text>
      <Text variant="muted">{label}</Text>
    </View>
  );
}

function PlayDuel({ profile }: { profile: LeagueProfile }) {
  const router = useRouter();
  const colors = useColors();
  const start = useStartDuel();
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
        <Swords size={18} color={colors.primaryForeground} aria-hidden />
        <Text>{open ? 'Reprendre le duel en cours' : 'Lancer un duel'}</Text>
      </Button>
      <Text variant="muted">{rankedLeftText(profile)}</Text>
      <Text variant="muted">
        {`Toutes les créatures se battent au niveau ${profile.level} : c’est l’équipe et la tactique qui comptent. Une victoire rapporte ${RULES.league.win.foulees} Foulées et ${RULES.league.win.xp} XP.`}
      </Text>
    </View>
  );
}

export function LeaguePanel() {
  const { data, error, isPending, refetch } = useLeagueProfile();
  if (!data) {
    return (
      <QueryState
        isPending={isPending}
        error={error}
        onRetry={() => void refetch()}
        loadingLabel="Chargement de la ligue"
      />
    );
  }
  return (
    <View className="gap-4">
      <View className="flex-row gap-3">
        <Stat
          label={`Division ${leagueDivision(data.rating).name}`}
          value={formatNumber(data.rating)}
        />
        <Stat label="Victoires" value={formatNumber(data.wins)} />
        <Stat label="Défaites" value={formatNumber(data.losses)} />
      </View>
      <PlayDuel profile={data} />
    </View>
  );
}

export function DuelHistory() {
  const router = useRouter();
  const { data } = useDuels();
  if (!data || data.length === 0) {
    return <Text variant="muted">Aucun duel pour l’instant.</Text>;
  }
  return (
    <View className="gap-3">
      {data.map((duel) => {
        const battleId = duel.battleId;
        return (
          <View key={duel.id} className="bg-card border-border gap-2 rounded-xl border p-4">
            <Text>{duelSummary(duel)}</Text>
            {battleId && duel.result !== null ? (
              <Button
                variant="outline"
                onPress={() =>
                  router.push({ pathname: '/battle/[battleId]', params: { battleId } })
                }
              >
                <Text>Revoir le combat</Text>
              </Button>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}
