import { unwrap } from '@runmon/api-client';
import type { Activity, CreateActivityRequest } from '@runmon/contracts';
import {
  type InfiniteData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { api } from '@/shared/lib/api';
import { gameKeys } from '@/shared/lib/query-keys';

const PAGE_SIZE = 20;

/**
 * Envoi d'une sortie. En cas d'échec, l'écran propose de renvoyer la même
 * sortie (même `clientId`) : le serveur ne la comptera qu'une fois.
 */
export function useSubmitActivity() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateActivityRequest) => unwrap(api.POST('/api/v1/activities', { body })),
    onSuccess: (result) => {
      queryClient.setQueryData(gameKeys.activity(result.activity.id), result);
      return Promise.all(
        [
          gameKeys.activities,
          gameKeys.creatures,
          gameKeys.player,
          gameKeys.drops,
          gameKeys.territory,
          // Une sortie fait avancer les missions, le boss d'équipe et la quête de saison.
          gameKeys.missions,
          gameKeys.crew,
          gameKeys.season,
        ].map((queryKey) => queryClient.invalidateQueries({ queryKey })),
      );
    },
  });
}

export function useActivity(activityId: string) {
  return useQuery({
    queryKey: gameKeys.activity(activityId),
    queryFn: () =>
      unwrap(api.GET('/api/v1/activities/{activityId}', { params: { path: { activityId } } })),
  });
}

export function useActivityList() {
  return useInfiniteQuery({
    queryKey: gameKeys.activityList(),
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      unwrap(
        api.GET('/api/v1/activities', {
          params: { query: { limit: PAGE_SIZE, ...(pageParam ? { cursor: pageParam } : {}) } },
        }),
      ),
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    select: (data: InfiniteData<{ items: Activity[] }>) => data.pages.flatMap((p) => p.items),
  });
}
