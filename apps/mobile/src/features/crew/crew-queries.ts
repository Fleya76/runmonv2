import { unwrap } from '@runmon/api-client';
import type { CreateCrewRequest } from '@runmon/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/shared/lib/api';
import { gameKeys } from '@/shared/lib/query-keys';

/** L'équipe du joueur, ou `null` s'il n'en a pas. */
export function useMyCrew() {
  return useQuery({
    queryKey: gameKeys.myCrew(),
    queryFn: async () => (await unwrap(api.GET('/api/v1/crews/mine'))).crew,
  });
}

export function useCrewList(search: string) {
  return useQuery({
    queryKey: gameKeys.crewList(search),
    queryFn: async () =>
      (await unwrap(api.GET('/api/v1/crews', { params: { query: search ? { search } : {} } })))
        .items,
  });
}

/** L'équipe d'un code d'invitation (ADR 0034), avant de la rejoindre. */
export function useCrewInvite(code: string) {
  return useQuery({
    queryKey: gameKeys.crewInvite(code),
    queryFn: () => unwrap(api.GET('/api/v1/crews/invites/{code}', { params: { path: { code } } })),
    // Un code inconnu ne devient pas valide en réessayant.
    retry: false,
  });
}

/** Entrer dans une équipe ou en sortir change aussi la carte (alliés). */
function useCrewChange<TInput, TResult>(mutationFn: (input: TInput) => Promise<TResult>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () =>
      Promise.all(
        [gameKeys.crew, gameKeys.territory].map((queryKey) =>
          queryClient.invalidateQueries({ queryKey }),
        ),
      ),
  });
}

export function useCreateCrew() {
  return useCrewChange((body: CreateCrewRequest) => unwrap(api.POST('/api/v1/crews', { body })));
}

export function useJoinCrew() {
  return useCrewChange((crewId: string) =>
    unwrap(api.POST('/api/v1/crews/{crewId}/join', { params: { path: { crewId } } })),
  );
}

export function useLeaveCrew() {
  return useCrewChange(() => unwrap(api.POST('/api/v1/crews/leave')));
}

/** Réservé au responsable : l'exclu ne peut pas revenir avant 7 jours. */
export function useExcludeMember() {
  return useCrewChange((playerId: string) =>
    unwrap(
      api.POST('/api/v1/crews/members/{playerId}/exclude', { params: { path: { playerId } } }),
    ),
  );
}

/** La récompense du boss crédite des Foulées et des Essences. */
export function useClaimRaid() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => unwrap(api.POST('/api/v1/crews/raid/claim')),
    onSuccess: () =>
      Promise.all(
        [gameKeys.crew, gameKeys.player].map((queryKey) =>
          queryClient.invalidateQueries({ queryKey }),
        ),
      ),
  });
}
