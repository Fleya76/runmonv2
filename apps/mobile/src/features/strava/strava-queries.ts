import { unwrap } from '@runmon/api-client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { api } from '@/shared/lib/api';
import { gameKeys } from '@/shared/lib/query-keys';

/** Pendant un import, l'état est relu toutes les 3 s : les sorties arrivent d'elles-mêmes. */
export function useStravaStatus() {
  return useQuery({
    queryKey: gameKeys.strava,
    queryFn: () => unwrap(api.GET('/api/v1/strava')),
    refetchInterval: (query) => ((query.state.data?.pendingImports ?? 0) > 0 ? 3_000 : false),
  });
}

/** Les sorties importées changent la liste, les créatures et le profil. */
export function useRefreshGame() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all(
      [gameKeys.strava, gameKeys.activities, gameKeys.creatures, gameKeys.player].map((queryKey) =>
        queryClient.invalidateQueries({ queryKey }),
      ),
    );
}

/**
 * Ouvre la page d'autorisation de Strava dans un navigateur intégré, puis lit
 * l'issue dans l'adresse de retour (`runmon://strava?status=…`). Renvoie cette
 * issue, ou `null` si le joueur a fermé la page.
 */
export function useConnectStrava() {
  const refresh = useRefreshGame();
  return useMutation({
    mutationFn: async (): Promise<unknown> => {
      const returnUrl = Linking.createURL('strava');
      const { authorizeUrl } = await unwrap(
        api.POST('/api/v1/strava/authorize', { body: { returnUrl } }),
      );
      const result = await WebBrowser.openAuthSessionAsync(authorizeUrl, returnUrl);
      if (result.type !== 'success') return null;
      return Linking.parse(result.url).queryParams?.status ?? null;
    },
    onSettled: refresh,
  });
}

export function useSyncStrava() {
  const refresh = useRefreshGame();
  return useMutation({
    mutationFn: () => unwrap(api.POST('/api/v1/strava/sync')),
    onSuccess: refresh,
  });
}

export function useDisconnectStrava() {
  const refresh = useRefreshGame();
  return useMutation({
    mutationFn: () => unwrap(api.DELETE('/api/v1/strava')),
    onSuccess: refresh,
  });
}
