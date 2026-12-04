import { dropRolls, RULES, type SpawnCondition, type TerrainTag } from '@runmon/game-core';
import { gameVocabulary } from '../../shared/i18n/game';
import { pick } from '../../shared/i18n/messages';
import { dropMessages } from './i18n';

/** Ce que l'écran de résultat sait de la sortie pour expliquer une rencontre. */
export interface EncounterRun {
  terrain: readonly TerrainTag[];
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
  const t = pick(dropMessages).reason;
  const terrain = spawn.terrainAnyOf?.find((tag) => run.terrain.includes(tag));
  if (terrain) return t.terrain(gameVocabulary().terrains[terrain]);
  if (spawn.minGroupSize !== undefined) return t.group;
  if (spawn.minElevationGainM !== undefined) return t.elevation(run.elevationGainM);
  if (spawn.minDistanceM !== undefined) return t.distance;
  if (spawn.linear) return t.linear;
  if (spawn.fasterThanUsual) return t.pace;
  return null;
}

/** Message d'une sortie sans rencontre : ce qui aurait augmenté les chances. */
export function noEncounterHint(distanceM: number, format: (meters: number) => string): string {
  const t = pick(dropMessages);
  const { minDistanceM, extraRollEveryM, maxPerRun } = RULES.drop;
  if (distanceM < minDistanceM) {
    return t.tooShort(format(minDistanceM), format(minDistanceM - distanceM));
  }
  const rolls = dropRolls(distanceM);
  if (rolls >= maxPerRun) return t.maxRolls;
  const next = rolls * extraRollEveryM;
  return t.nextRoll(format(next), rolls + 1, format(next - distanceM));
}
