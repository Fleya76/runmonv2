import { unwrap } from '@runmon/api-client';
import type { BuyEssencesRequest, ChooseStarterRequest } from '@runmon/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/shared/lib/api';
import { gameKeys } from '@/shared/lib/query-keys';

export function usePlayer() {
  return useQuery({
    queryKey: gameKeys.player,
    queryFn: () => unwrap(api.GET('/api/v1/player')),
  });
}

/**
 * Choix du starter. Le profil n'est pas rechargé ici : l'écran de navigation
 * basculerait aussitôt vers le camp et le joueur ne verrait pas son compagnon
 * le rejoindre. C'est `useEnterCamp` qui termine l'onboarding.
 */
export function useChooseStarter() {
  return useMutation({
    mutationFn: (body: ChooseStarterRequest) =>
      unwrap(api.POST('/api/v1/player/starter', { body })),
  });
}

/** Recharge le profil (désormais `onboarded`) : la navigation ouvre alors le camp. */
export function useEnterCamp() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: gameKeys.player }),
        queryClient.invalidateQueries({ queryKey: gameKeys.creatures }),
      ]),
  });
}

/**
 * Achat d'Essences avec des Foulées. L'identifiant d'achat est tiré une fois par
 * demande : renvoyer la même demande après une coupure ne débite qu'une fois.
 */
export function useBuyEssences() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: BuyEssencesRequest) => unwrap(api.POST('/api/v1/shop/essences', { body })),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: gameKeys.player }),
        queryClient.invalidateQueries({ queryKey: gameKeys.creatures }),
      ]),
  });
}

/** Accord ou refus de la mesure de rétention (ADR 0031). */
export function useAnalyticsConsent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (enabled: boolean) =>
      unwrap(api.PUT('/api/v1/player/analytics', { body: { enabled } })),
    onSuccess: (player) => queryClient.setQueryData(gameKeys.player, player),
  });
}
