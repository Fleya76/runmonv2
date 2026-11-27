import { dropRolls, RULES, type SpawnCondition, TERRAIN_LABELS } from '@runmon/game-core';

/** Ce que l'écran de résultat sait de la sortie pour expliquer une rencontre. */
export interface EncounterRun {
  terrain: readonly (keyof typeof TERRAIN_LABELS)[];
  elevationGainM: number;
}

/**
 * Pourquoi cette créature est apparue, pour que le joueur puisse chercher à recommencer.
 * `null` pour une espèce sans condition particulière. La chaleur n'est jamais citée : le jeu
 * ne doit pas inciter à courir dans des conditions dangereuses.
 */
export function encounterReason(
  spawn: SpawnCondition | null | undefined,
  run: EncounterRun,
): string | null {
  if (!spawn) return null;
  const terrain = spawn.terrainAnyOf?.find((tag) => run.terrain.includes(tag));
  if (terrain) return `Repérée sur votre parcours : ${TERRAIN_LABELS[terrain]}`;
  if (spawn.minGroupSize !== undefined) return 'Attirée par votre sortie de groupe';
  if (spawn.minElevationGainM !== undefined) {
    return `Attirée par vos ${run.elevationGainM} m de dénivelé`;
  }
  if (spawn.minDistanceM !== undefined) return 'Attirée par votre longue distance';
  if (spawn.linear) return 'Attirée par votre sortie en ligne';
  if (spawn.fasterThanUsual) return 'Attirée par votre allure';
  return null;
}

/** Message d'une sortie sans rencontre : ce qui aurait augmenté les chances. */
export function noEncounterHint(distanceM: number, format: (meters: number) => string): string {
  const { minDistanceM, extraRollEveryM, maxPerRun } = RULES.drop;
  if (distanceM < minDistanceM) {
    return `Une créature peut vous suivre dès ${format(minDistanceM)} : il manquait ${format(minDistanceM - distanceM)}.`;
  }
  const rolls = dropRolls(distanceM);
  if (rolls >= maxPerRun) {
    return 'Pas de rencontre cette fois, malgré une belle distance. Changez de décor à la prochaine sortie !';
  }
  const next = rolls * extraRollEveryM;
  return `Pas de rencontre cette fois. À ${format(next)}, vous aurez ${rolls + 1} chances : il manquait ${format(next - distanceM)}.`;
}
