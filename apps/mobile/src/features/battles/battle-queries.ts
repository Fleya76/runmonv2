import { ApiError, unwrap } from '@runmon/api-client';
import type { BattleTurnRequest } from '@runmon/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/shared/lib/api';
import { gameKeys } from '@/shared/lib/query-keys';

export function useBattle(battleId: string) {
  return useQuery({
    queryKey: gameKeys.battle(battleId),
    queryFn: () =>
      unwrap(api.GET('/api/v1/battles/{battleId}', { params: { path: { battleId } } })),
  });
}

/**
 * Joue une action. Le combat renvoyé remplace le cache ; à la fin, les
 * rencontres, sorties et créatures sont rechargées (drop capturé ou parti).
 */
export function usePlayTurn(battleId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: BattleTurnRequest) =>
      unwrap(
        api.POST('/api/v1/battles/{battleId}/turns', { params: { path: { battleId } }, body }),
      ),
    onSuccess: async (battle) => {
      queryClient.setQueryData(gameKeys.battle(battleId), battle);
      if (battle.status === 'finished') {
        await Promise.all(
          [
            gameKeys.drops,
            gameKeys.activities,
            gameKeys.creatures,
            gameKeys.territory,
            // Un duel change le classement, les Foulées, l'XP du jour et les missions.
            gameKeys.league,
            gameKeys.missions,
            gameKeys.season,
            gameKeys.crew,
            gameKeys.player,
          ].map((queryKey) => queryClient.invalidateQueries({ queryKey })),
        );
      }
    },
    onError: async (error) => {
      // Le combat a avancé ailleurs (autre appareil, expiration) : on le recharge.
      if (error instanceof ApiError && error.code === 'BATTLE_STEP_MISMATCH') {
        await queryClient.invalidateQueries({ queryKey: gameKeys.battle(battleId) });
      }
    },
  });
}
