import { ELEMENT_TYPES, type ElementType, findSpecies, RARITIES } from '@runmon/game-core';

/** Ordres de la collection. */
export const COLLECTION_SORTS = ['level', 'rarity', 'recent'] as const;
export type CollectionSort = (typeof COLLECTION_SORTS)[number];

export const SORT_LABELS: Record<CollectionSort, string> = {
  level: 'Niveau',
  rarity: 'Rareté',
  recent: 'Récentes',
};

interface Collected {
  speciesId: string;
  level: number;
  capturedAt: string;
}

const rarityRank = (speciesId: string) => {
  const species = findSpecies(speciesId);
  return species ? RARITIES.indexOf(species.rarity) : -1;
};

/** Trie sans modifier la liste ; à égalité, le niveau puis la date de capture départagent. */
export function sortCreatures<T extends Collected>(list: readonly T[], sort: CollectionSort): T[] {
  const byLevel = (a: T, b: T) => b.level - a.level;
  const byRecent = (a: T, b: T) => b.capturedAt.localeCompare(a.capturedAt);
  return [...list].sort((a, b) => {
    if (sort === 'rarity') {
      return rarityRank(b.speciesId) - rarityRank(a.speciesId) || byLevel(a, b) || byRecent(a, b);
    }
    if (sort === 'recent') return byRecent(a, b) || byLevel(a, b);
    return byLevel(a, b) || byRecent(a, b);
  });
}

/** Types présents dans la liste, dans l'ordre du catalogue : seuls filtres utiles. */
export function typesIn(list: readonly { speciesId: string }[]): ElementType[] {
  const present = new Set(list.map((creature) => findSpecies(creature.speciesId)?.type));
  return ELEMENT_TYPES.filter((type) => present.has(type));
}

export function filterByType<T extends { speciesId: string }>(
  list: readonly T[],
  type: ElementType | null,
): T[] {
  return type
    ? list.filter((creature) => findSpecies(creature.speciesId)?.type === type)
    : [...list];
}

/** Au-delà de 3 lignes de grille, filtrer par type aide à chercher ; en dessous, tout se voit. */
const TYPE_FILTER_MIN_RESERVE = 10;

/**
 * Filtres de type de la réserve : seulement s'il y a de quoi chercher (plusieurs
 * types, réserve longue), ou si un filtre est actif (il doit rester retirable).
 */
export function showTypeFilters(
  reserveCount: number,
  typeCount: number,
  active: ElementType | null,
): boolean {
  if (active !== null) return true;
  return typeCount > 1 && reserveCount >= TYPE_FILTER_MIN_RESERVE;
}
