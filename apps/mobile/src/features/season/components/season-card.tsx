import { unwrap } from '@runmon/api-client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { View } from 'react-native';
import { CreatureAvatar } from '@/features/creatures';
import { Banner } from '@/shared/components/banner';
import { GameIcon } from '@/shared/components/game-icon';
import { PixelFrame } from '@/shared/components/pixel-frame';
import { ProgressBar } from '@/shared/components/progress-bar';
import { QueryState } from '@/shared/components/query-state';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { api } from '@/shared/lib/api';
import { describeApiError } from '@/shared/lib/form-errors';
import { gameKeys } from '@/shared/lib/query-keys';
import { rewardHaptic } from '@/shared/lib/haptics';
import { lastSeasonText, legendaryText, seasonResetText, seasonTimeLeft } from '../season-text';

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
  const { data: season, error: loadError, refetch } = useSeason();
  const legendary = useClaimLegendary();
  const reward = useClaimSeasonReward();
  if (!season) {
    // Chargement : rien (la carte est une section de l'Arène). Échec : le dire et réessayer.
    return loadError ? (
      <QueryState
        isPending={false}
        error={loadError}
        onRetry={() => void refetch()}
        loadingLabel="Chargement de la saison"
      />
    ) : null;
  }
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
      {/* La piste mène au légendaire (DA § 4.5) : sa silhouette au bout, révélée une fois la quête finie. */}
      <View className="flex-row items-center gap-3">
        <View className="flex-1">
          <ProgressBar
            tone="reward"
            value={quest.target > 0 ? quest.points / quest.target : 0}
            label={`Quête du légendaire : ${quest.points} sur ${quest.target} points`}
          />
        </View>
        <CreatureAvatar speciesId={quest.speciesId} size={64} silhouette={!quest.done} />
      </View>
      <Text>{legendaryText(season)}</Text>
      {error ? <Banner tone="error" message={describeApiError(error)} /> : null}
      {quest.done && !quest.claimed ? (
        <Button
          variant="reward"
          size="lg"
          pending={legendary.isPending}
          onPress={() => legendary.mutate(undefined, { onSuccess: rewardHaptic })}
        >
          <Text>Recevoir le légendaire</Text>
        </Button>
      ) : null}
      {season.lastSeason ? (
        <>
          <Text variant="muted">{lastSeasonText(season.lastSeason)}</Text>
          {season.lastSeason.claimed ? null : (
            <Button
              variant="reward"
              pending={reward.isPending}
              onPress={() => reward.mutate(undefined, { onSuccess: rewardHaptic })}
            >
              <Text>{`Prendre ${season.lastSeason.foulees} Foulées`}</Text>
            </Button>
          )}
        </>
      ) : null}
      <Text variant="muted">{seasonResetText()}</Text>
    </PixelFrame>
  );
}
