import { unwrap } from '@runmon/api-client';
import type { ChooseStarterRequest } from '@runmon/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/shared/lib/api';
import { gameKeys } from '@/shared/lib/query-keys';

export function usePlayer() {
  return useQuery({
    queryKey: gameKeys.player,
    queryFn: () => unwrap(api.GET('/api/v1/player')),
  });
}

export function useChooseStarter() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: ChooseStarterRequest) =>
      unwrap(api.POST('/api/v1/player/starter', { body })),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: gameKeys.player }),
        queryClient.invalidateQueries({ queryKey: gameKeys.creatures }),
      ]),
  });
}
