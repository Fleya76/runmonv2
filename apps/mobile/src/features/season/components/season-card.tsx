import { unwrap } from '@runmon/api-client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { View } from 'react-native';
import { Banner } from '@/shared/components/banner';
import { GameIcon } from '@/shared/components/game-icon';
import { PixelFrame } from '@/shared/components/pixel-frame';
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
    <PixelFrame
      variant="panel"
      ring={quest.done && !quest.claimed ? 'gold' : 'violet'}
      raised
      contentClassName="gap-3 p-4"
    >
      <View className="flex-row items-center gap-2">
        <GameIcon name="crystal" size={36} />
        <View className="flex-1">
          <Text variant="h4">Saison en cours</Text>
          <Text variant="micro">{timeLeftNow(season.endsAt)}</Text>
        </View>
      </View>
      <ProgressBar
        tone="reward"
        value={quest.target > 0 ? quest.points / quest.target : 0}
        label={`Quête du légendaire : ${quest.points} sur ${quest.target} points`}
      />
      <Text>{legendaryText(season)}</Text>
      {error ? <Banner tone="error" message={describeApiError(error)} /> : null}
      {quest.done && !quest.claimed ? (
        <Button
          variant="reward"
          size="lg"
          pending={legendary.isPending}
          onPress={() => legendary.mutate()}
        >
          <Text>Recevoir le légendaire</Text>
        </Button>
      ) : null}
      {season.lastSeason ? (
        <>
          <Text variant="muted">{lastSeasonText(season.lastSeason)}</Text>
          {season.lastSeason.claimed ? null : (
            <Button variant="reward" pending={reward.isPending} onPress={() => reward.mutate()}>
              <Text>{`Prendre ${season.lastSeason.foulees} Foulées`}</Text>
            </Button>
          )}
        </>
      ) : null}
      <Text variant="muted">
        À chaque nouvelle saison, les classements se resserrent : la moitié de votre avance est
        gardée.
      </Text>
    </PixelFrame>
  );
}
