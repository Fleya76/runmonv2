import { ELEMENT_TYPES, type ElementType } from './elements.js';
import { RULES } from './rules.js';

const R = RULES.crew.raid;

/** Type du boss de la semaine : il tourne, pour que chaque type d'Essence y passe. */
export function raidBossType(week: number): ElementType {
  const index = ((week % ELEMENT_TYPES.length) + ELEMENT_TYPES.length) % ELEMENT_TYPES.length;
  return ELEMENT_TYPES[index] ?? 'normal';
}

/** PV du boss : proportionnels à la taille de l'équipe, pour un effort égal par membre. */
export function raidHp(members: number): number {
  return Math.max(R.minHp, members * R.hpPerMember);
}

/**
 * Dégâts d'un membre au boss de la semaine (ADR 0019) : les kilomètres comptent
 * le plus, les victoires sans courir comptent aussi. Chacun contribue à sa façon.
 */
export function raidPoints(week: { distanceM: number; wins: number }): number {
  return Math.floor(week.distanceM / 1000) * R.perKm + week.wins * R.perWin;
}
