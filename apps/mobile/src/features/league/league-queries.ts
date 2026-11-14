import { unwrap } from '@runmon/api-client';
import type { StartDuelRequest, UpdateLeagueDefenseRequest } from '@runmon/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/shared/lib/api';
import { gameKeys } from '@/shared/lib/query-keys';

export function useLeagueProfile() {
  return useQuery({
    queryKey: gameKeys.leagueProfile(),
    queryFn: () => unwrap(api.GET('/api/v1/league')),
  });
}

export function useDuels() {
  return useQuery({
    queryKey: gameKeys.duels(),
    queryFn: async () => (await unwrap(api.GET('/api/v1/league/duels'))).items,
  });
}

/** Lance un duel, ou reprend celui qui est en cours. */
export function useStartDuel() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: StartDuelRequest) => unwrap(api.POST('/api/v1/league/duels', { body })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: gameKeys.league }),
  });
}

export function useUpdateLeagueDefense() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: UpdateLeagueDefenseRequest) =>
      unwrap(api.PUT('/api/v1/league/defense', { body })),
    onSuccess: (profile) => queryClient.setQueryData(gameKeys.leagueProfile(), profile),
  });
}
