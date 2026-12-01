import { type RunContext, runCategories } from './activity/run-context.js';
import { type Rng } from './rng.js';
import { RULES } from './rules.js';
import {
  RARITY_DROP_WEIGHT,
  SPECIES,
  type SpawnCondition,
  type SpeciesDefinition,
} from './species.js';

/** Bonus de drop lié au streak : +2 % par semaine active, plafonné à +20 % (specs 6.4). */
export function streakBonus(streakWeeks: number): number {
  const rules = RULES.drop;
  return Math.min(rules.maxStreakBonus, Math.max(0, streakWeeks) * rules.streakBonusPerWeek);
}

/** Probabilité qu'une sortie déclenche une rencontre. */
export function dropChance(distanceM: number, streakWeeks: number): number {
  const rules = RULES.drop;
  if (distanceM < rules.minDistanceM) return 0;
  const base = Math.min(
    rules.maxBaseChance,
    rules.baseChance + rules.chancePerKm * (distanceM / 1000),
  );
  return Math.min(1, base * (1 + streakBonus(streakWeeks)));
}

export function matchesSpawn(
  spawn: SpawnCondition,
  context: RunContext,
  categories = runCategories(context),
): boolean {
  if (!categories.includes(spawn.category)) return false;
  if (spawn.terrainAnyOf && !spawn.terrainAnyOf.some((tag) => context.terrain.includes(tag))) {
    return false;
  }
  if (spawn.minDistanceM !== undefined && context.distanceM < spawn.minDistanceM) return false;
  if (spawn.minElevationGainM !== undefined && context.elevationGainM < spawn.minElevationGainM) {
    return false;
  }
  if (spawn.minTemperatureC !== undefined) {
    if (!context.weather || context.weather.temperatureC < spawn.minTemperatureC) return false;
  }
  if (spawn.minGroupSize !== undefined && context.groupSize < spawn.minGroupSize) return false;
  if (spawn.linear && !context.isLinear) return false;
  if (spawn.fasterThanUsual && !context.fasterThanUsual) return false;
  return true;
}

/** Créatures sauvages qui peuvent apparaître lors de cette sortie. */
export function eligibleSpecies(context: RunContext): SpeciesDefinition[] {
  const categories = runCategories(context);
  return SPECIES.filter(
    (species) => species.spawn !== null && matchesSpawn(species.spawn, context, categories),
  );
}

/**
 * Tire la rencontre d'une sortie, ou `null`. Le tirage est entièrement
 * déterminé par `rng` : le serveur le graine avec l'identifiant de l'activité,
 * si bien qu'un retraitement redonne le même résultat.
 */
export function rollDrop(
  context: RunContext,
  rng: Rng,
  options: { streakWeeks: number },
): SpeciesDefinition | null {
  if (!rng.chance(dropChance(context.distanceM, options.streakWeeks))) return null;
  return rng.weighted(eligibleSpecies(context), (s) => RARITY_DROP_WEIGHT[s.rarity]) ?? null;
}

/**
 * Première sortie du joueur (règles v6) : une rencontre garantie, toujours commune,
 * pour que la première capture soit à sa portée. Repli sur toute espèce éligible
 * si aucune commune ne l'est.
 */
function firstRunDrop(context: RunContext, rng: Rng): SpeciesDefinition | null {
  const eligible = eligibleSpecies(context);
  const commons = eligible.filter((species) => species.rarity === 'common');
  const pool = commons.length > 0 ? commons : eligible;
  return rng.weighted(pool, (s) => RARITY_DROP_WEIGHT[s.rarity]) ?? null;
}

/** Nombre de tirages de rencontre d'une sortie : un, plus un par tranche complète de 5 km. */
export function dropRolls(distanceM: number): number {
  const { extraRollEveryM, maxPerRun } = RULES.drop;
  return Math.min(maxPerRun, 1 + Math.floor(distanceM / extraRollEveryM));
}

/**
 * Rencontres d'une sortie (ADR 0013). Le premier tirage est celui de `rollDrop` ;
 * chaque tirage supplémentaire a la chance d'une sortie de 5 km. Même graine,
 * mêmes rencontres.
 */
export function rollDrops(
  context: RunContext,
  rng: Rng,
  options: { streakWeeks: number; firstRun?: boolean },
): SpeciesDefinition[] {
  const first =
    options.firstRun === true && context.distanceM >= RULES.drop.firstRunMinDistanceM
      ? firstRunDrop(context, rng)
      : rollDrop(context, rng, options);
  const drops = first ? [first] : [];
  const extraChance = dropChance(RULES.drop.extraRollEveryM, options.streakWeeks);
  for (let roll = 1; roll < dropRolls(context.distanceM); roll += 1) {
    if (!rng.chance(extraChance)) continue;
    const species = rng.weighted(eligibleSpecies(context), (s) => RARITY_DROP_WEIGHT[s.rarity]);
    if (species) drops.push(species);
  }
  return drops;
}
