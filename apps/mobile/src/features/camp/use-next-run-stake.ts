import { speciesInfo, useCreatures } from '@/features/creatures';
import { openRunMissions, useMissions } from '@/features/missions';
import { usePlayer } from '@/features/player';
import { nextRunPanel } from './camp-text';

/**
 * L'enjeu principal de la prochaine sortie, en une ligne : la première du panneau
 * « Prochaine sortie » du Camp, déjà triée par utilité. `null` tant que le joueur
 * n'est pas chargé : le départ n'attend jamais ces données.
 */
export function useNextRunStake(): string | null {
  const { data: player } = usePlayer();
  const { data: creatures } = useCreatures();
  const { data: missions } = useMissions();
  if (!player) return null;
  const active = creatures?.find((creature) => creature.isActive);
  const activeName = active ? speciesInfo(active.speciesId).name : '';
  const panel = nextRunPanel({
    run: player,
    active,
    activeName,
    runMissions: openRunMissions(missions),
  });
  return panel.lines.at(0) ?? null;
}
