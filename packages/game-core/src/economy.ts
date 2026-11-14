import { RULES } from './rules.js';

/** Foulées gagnées par une sortie : par km complet crédité (ADR 0014). */
export function fouleesForRun(creditedXp: number): number {
  return Math.floor(creditedXp / 1000) * RULES.foulees.perKm;
}

/**
 * XP « Partout » réellement accordée (duels, missions) : ce qui reste du plafond
 * quotidien. La course n'est pas concernée : elle garde son propre plafond.
 */
export function homeXpGrant(requested: number, alreadyToday: number): number {
  const left = Math.max(0, RULES.homeXp.dailyCap - Math.max(0, alreadyToday));
  return Math.min(Math.max(0, Math.floor(requested)), left);
}
