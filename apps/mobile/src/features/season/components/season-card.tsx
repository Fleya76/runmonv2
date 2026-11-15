import { unwrap } from '@runmon/api-client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { View } from 'react-native';
import { Banner } from '@/shared/components/banner';
import { ProgressBar } from '@/shared/components/progress-bar';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { api } from '@/shared/lib/api';
import { describeApiError } from '@/shared/lib/form-errors';
import { gameKeys } from '@/shared/lib/query-keys';
import { lastSeasonText, legendaryText, seasonTimeLeft } from '../season-text';

function useSeason() {
  return useQuery({
    queryKey: gameKeys.season,
    queryFn: () => unwrap(api.GET('/api/v1/season')),
  });
}

/** Le légendaire rejoint les créatures : leur liste est à recharger. */
function useClaimLegendary() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => unwrap(api.POST('/api/v1/season/legendary/claim')),
    onSuccess: () =>
      Promise.all(
        [gameKeys.season, gameKeys.creatures, gameKeys.player].map((queryKey) =>
          queryClient.invalidateQueries({ queryKey }),
        ),
      ),
  });
}

function useClaimSeasonReward() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => unwrap(api.POST('/api/v1/season/reward/claim')),
    onSuccess: (season) => {
      queryClient.setQueryData(gameKeys.season, season);
      return queryClient.invalidateQueries({ queryKey: gameKeys.player });
    },
  });
}

/** Module-level : `Date.now()` n'est pas appelé pendant le rendu. */
function timeLeftNow(endsAt: string): string {
  return seasonTimeLeft({ endsAt }, Date.now());
}

/** Saison en cours : temps restant, quête du légendaire, récompense de la saison passée. */
export function SeasonCard() {
  const { data: season } = useSeason();
  const legendary = useClaimLegendary();
  const reward = useClaimSeasonReward();
  if (!season) return null;
  const error = legendary.error ?? reward.error;
  const quest = season.legendary;

  return (
    <View className="bg-card border-border gap-3 rounded-xl border p-4">
      <Text className="font-bold">{`Saison en cours · ${timeLeftNow(season.endsAt)}`}</Text>
      <ProgressBar
        value={quest.target > 0 ? quest.points / quest.target : 0}
        label={`Quête du légendaire : ${quest.points} sur ${quest.target} points`}
      />
      <Text>{legendaryText(season)}</Text>
      {error ? <Banner tone="error" message={describeApiError(error)} /> : null}
      {quest.done && !quest.claimed ? (
        <Button pending={legendary.isPending} onPress={() => legendary.mutate()}>
          <Text>Recevoir le légendaire</Text>
        </Button>
      ) : null}
      {season.lastSeason ? (
        <>
          <Text variant="muted">{lastSeasonText(season.lastSeason)}</Text>
          {season.lastSeason.claimed ? null : (
            <Button variant="outline" pending={reward.isPending} onPress={() => reward.mutate()}>
              <Text>{`Prendre ${season.lastSeason.foulees} Foulées`}</Text>
            </Button>
          )}
        </>
      ) : null}
      <Text variant="muted">
        À chaque nouvelle saison, les classements se resserrent : la moitié de votre avance est
        gardée.
      </Text>
    </View>
  );
}
