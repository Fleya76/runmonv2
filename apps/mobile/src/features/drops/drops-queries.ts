import { unwrap } from '@runmon/api-client';
import type { ClaimDropRequest } from '@runmon/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/shared/lib/api';
import { gameKeys } from '@/shared/lib/query-keys';

export function usePendingDrops() {
  return useQuery({
    queryKey: gameKeys.drops,
    queryFn: async () => (await unwrap(api.GET('/api/v1/drops'))).items,
  });
}

/** Engage (ou reprend) le combat contre la créature d'un drop. */
export function useStartBattle(dropId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () =>
      unwrap(api.POST('/api/v1/drops/{dropId}/battle', { params: { path: { dropId } } })),
    onSuccess: async (battle) => {
      queryClient.setQueryData(gameKeys.battle(battle.id), battle);
      await queryClient.invalidateQueries({ queryKey: gameKeys.drops });
    },
  });
}

export function useClaimDrop(dropId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (decision: ClaimDropRequest['decision']) =>
      unwrap(
        api.POST('/api/v1/drops/{dropId}/claim', {
          params: { path: { dropId } },
          body: { decision },
        }),
      ),
    onSuccess: () =>
      Promise.all(
        [gameKeys.drops, gameKeys.activities, gameKeys.creatures, gameKeys.player].map((queryKey) =>
          queryClient.invalidateQueries({ queryKey }),
        ),
      ),
  });
}
