import { RULES } from './rules.js';

const DAY_MS = 24 * 3600 * 1000;

/**
 * Jours de repos complets avant une sortie (jours UTC), plafonnés. Sans sortie
 * récente connue (nouveau joueur, retour après une pause), le bonus est maximal.
 */
export function restDays(previousStartMs: number | null, startMs: number): number {
  const { maxDays } = RULES.restBonus;
  if (previousStartMs === null) return maxDays;
  const gap = Math.floor(startMs / DAY_MS) - Math.floor(previousStartMs / DAY_MS) - 1;
  return Math.min(maxDays, Math.max(0, gap));
}

/** XP en plus de l'XP créditée, pour `days` jours de repos. */
export function restBonusXp(creditedXp: number, days: number): number {
  return Math.floor(creditedXp * RULES.restBonus.perDay * days);
}
