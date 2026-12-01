import { findSpecies, RARITIES } from '@runmon/game-core';

/** Rencontres montrées d'emblée ; les autres attendent, repliées (ADR 0035). */
export const VISIBLE_DROPS = 3;

/**
 * Rencontres en attente, la plus rare d'abord : un arriéré se lit comme un choix
 * (laquelle affronter), pas comme une dette. À rareté égale, la plus ancienne.
 */
export function byRarity<T extends { speciesId: string }>(drops: readonly T[]): T[] {
  const rank = (drop: T) => {
    const rarity = findSpecies(drop.speciesId)?.rarity;
    return rarity ? RARITIES.indexOf(rarity) : -1;
  };
  return drops
    .map((drop, index) => ({ drop, index }))
    .sort((a, b) => rank(b.drop) - rank(a.drop) || a.index - b.index)
    .map(({ drop }) => drop);
}
