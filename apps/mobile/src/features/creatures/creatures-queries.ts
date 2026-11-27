import { unwrap } from '@runmon/api-client';
import type { Creature, CreatureLocation } from '@runmon/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/shared/lib/api';
import { gameKeys } from '@/shared/lib/query-keys';

/** Équipe puis réserve : 35 créatures au plus, sans pagination. */
export function useCreatures() {
  return useQuery({
    queryKey: gameKeys.creatureLists(),
    queryFn: async () => (await unwrap(api.GET('/api/v1/creatures'))).items,
  });
}

export function useCreature(creatureId: string) {
  return useQuery({
    queryKey: gameKeys.creature(creatureId),
    queryFn: () =>
      unwrap(api.GET('/api/v1/creatures/{creatureId}', { params: { path: { creatureId } } })),
  });
}

/** Espèces vues et capturées (ADR 0030) ; les fiches viennent du catalogue embarqué. */
export function useBestiary() {
  return useQuery({
    queryKey: gameKeys.bestiary(),
    queryFn: () => unwrap(api.GET('/api/v1/bestiary')),
  });
}

/** Une action change aussi les autres créatures (créature active) et le profil. */
function useCreatureAction<TInput>(mutationFn: (input: TInput) => Promise<Creature>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: (creature) => {
      queryClient.setQueryData(gameKeys.creature(creature.id), creature);
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: gameKeys.creatures }),
        queryClient.invalidateQueries({ queryKey: gameKeys.player }),
      ]);
    },
  });
}

export function useActivateCreature(creatureId: string) {
  return useCreatureAction(() =>
    unwrap(
      api.POST('/api/v1/creatures/{creatureId}/activate', { params: { path: { creatureId } } }),
    ),
  );
}

export function useMoveCreature(creatureId: string) {
  return useCreatureAction((location: CreatureLocation) =>
    unwrap(
      api.POST('/api/v1/creatures/{creatureId}/move', {
        params: { path: { creatureId } },
        body: { location },
      }),
    ),
  );
}

/** `useEssences` : payer la condition de course en Essences si elle n'est pas remplie. */
export function useEvolveCreature(creatureId: string) {
  return useCreatureAction((input: { useEssences: boolean }) =>
    unwrap(
      api.POST('/api/v1/creatures/{creatureId}/evolve', {
        params: { path: { creatureId } },
        body: { useEssences: input.useEssences },
      }),
    ),
  );
}
