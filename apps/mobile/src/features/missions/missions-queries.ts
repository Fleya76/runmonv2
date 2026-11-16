import { unwrap } from '@runmon/api-client';
import type { Mission } from '@runmon/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/shared/lib/api';
import { gameKeys } from '@/shared/lib/query-keys';

export function useMissions() {
  return useQuery({
    queryKey: gameKeys.missions,
    queryFn: () => unwrap(api.GET('/api/v1/missions')),
  });
}

type MissionRef = Pick<Mission, 'day' | 'slot'>;

/** Réclamer une mission crédite des Foulées et de l'XP à la créature active. */
export function useClaimMission() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ day, slot }: MissionRef) =>
      unwrap(api.POST('/api/v1/missions/{day}/{slot}/claim', { params: { path: { day, slot } } })),
    onSuccess: () =>
      Promise.all(
        [gameKeys.missions, gameKeys.player, gameKeys.creatures].map((queryKey) =>
          queryClient.invalidateQueries({ queryKey }),
        ),
      ),
  });
}

export function useRerollMission() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ day, slot }: MissionRef) =>
      unwrap(api.POST('/api/v1/missions/{day}/{slot}/reroll', { params: { path: { day, slot } } })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: gameKeys.missions }),
  });
}

/** Les missions de la semaine ne donnent que des Foulées : missions et profil à recharger. */
function useWeeklyClaim<TInput>(mutationFn: (input: TInput) => Promise<unknown>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () =>
      Promise.all(
        [gameKeys.missions, gameKeys.player].map((queryKey) =>
          queryClient.invalidateQueries({ queryKey }),
        ),
      ),
  });
}

export function useClaimWeeklyMission() {
  return useWeeklyClaim((slot: number) =>
    unwrap(api.POST('/api/v1/missions/weekly/{slot}/claim', { params: { path: { slot } } })),
  );
}

export function useClaimWeeklyChest() {
  return useWeeklyClaim(() => unwrap(api.POST('/api/v1/missions/weekly/chest/claim')));
}
