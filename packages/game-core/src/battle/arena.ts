/**
 * Décor d'une rencontre sauvage (docs/design/direction-artistique.md § 4.3), tiré
 * de la sortie qui l'a fait apparaître : on combat là où l'on a couru.
 */
export const BATTLE_ARENAS = ['route', 'city', 'forest', 'mountain', 'shore'] as const;

export type BattleArena = (typeof BATTLE_ARENAS)[number];

/** Dénivelé positif à partir duquel une sortie se joue en montagne. */
export const MOUNTAIN_ELEVATION_M = 400;

const FOREST_TAGS = ['forest', 'conifer', 'park', 'trail', 'bocage', 'garrigue'];
const SHORE_TAGS = ['sea', 'sand', 'lake', 'river', 'pond'];
const CITY_TAGS = ['urban', 'periurban'];

/**
 * Le relief l'emporte, puis la nature traversée (bois, puis eau), puis la ville ;
 * une sortie sans milieu reconnu (campagne, chemin) se joue sur la route.
 * `terrain` : les `TerrainTag` de la sortie, tels qu'enregistrés.
 */
export function arenaFor(run: { terrain: readonly string[]; elevationGainM: number }): BattleArena {
  const has = (tags: readonly string[]) => run.terrain.some((tag) => tags.includes(tag));
  if (run.elevationGainM >= MOUNTAIN_ELEVATION_M) return 'mountain';
  if (has(FOREST_TAGS)) return 'forest';
  if (has(SHORE_TAGS)) return 'shore';
  if (has(CITY_TAGS)) return 'city';
  return 'route';
}
