import { unwrap } from '@runmon/api-client';
import type { UpdateZoneDefenseRequest } from '@runmon/contracts';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/shared/lib/api';
import { gameKeys } from '@/shared/lib/query-keys';
import { type MapBox, boxKey } from './map-geometry';

/** Cellules d'une zone de carte ; `null` : trop dézoomé, rien n'est demandé. */
export function useTerritoryCells(box: MapBox | null) {
  return useQuery({
    queryKey: gameKeys.territoryCells(box ? boxKey(box) : 'none'),
    queryFn: () =>
      box
        ? unwrap(api.GET('/api/v1/territory/cells', { params: { query: box } }))
        : Promise.resolve({ items: [], truncated: false }),
    enabled: box !== null,
    // Pendant un déplacement de la carte, les hexagones déjà chargés restent affichés.
    placeholderData: keepPreviousData,
  });
}

export function useZones() {
  return useQuery({
    queryKey: gameKeys.zones(),
    queryFn: async () => (await unwrap(api.GET('/api/v1/zones'))).items,
  });
}

export function useUpdateZoneDefense(zoneId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: UpdateZoneDefenseRequest) =>
      unwrap(api.PUT('/api/v1/zones/{zoneId}/defense', { params: { path: { zoneId } }, body })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: gameKeys.territory }),
  });
}

export function useSieges() {
  return useQuery({
    queryKey: gameKeys.sieges(),
    queryFn: async () => (await unwrap(api.GET('/api/v1/sieges'))).items,
  });
}

/** Engage (ou reprend) le combat d'un siège. Zone sans défenseur : réglé aussitôt. */
export function useStartSiege(siegeId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () =>
      unwrap(api.POST('/api/v1/sieges/{siegeId}/battle', { params: { path: { siegeId } } })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: gameKeys.territory }),
  });
}

export function useAssaults() {
  return useQuery({
    queryKey: gameKeys.assaults(),
    queryFn: () => unwrap(api.GET('/api/v1/assaults')),
  });
}

/** Lance (ou reprend) un assaut à distance contre une zone rivale. */
export function useStartAssault() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (zoneId: string) =>
      unwrap(api.POST('/api/v1/zones/{zoneId}/assault', { params: { path: { zoneId } } })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: gameKeys.assaults() }),
  });
}

export function useRent() {
  return useQuery({
    queryKey: gameKeys.rent(),
    queryFn: () => unwrap(api.GET('/api/v1/territory/rent')),
  });
}

export function useClaimRent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => unwrap(api.POST('/api/v1/territory/rent/claim')),
    onSuccess: (rent) => {
      queryClient.setQueryData(gameKeys.rent(), rent);
      return queryClient.invalidateQueries({ queryKey: gameKeys.player });
    },
  });
}
