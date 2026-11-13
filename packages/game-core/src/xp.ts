import { RULES } from './rules.js';

/**
 * XP (en mètres) pour passer du niveau `level` au suivant : 500 × n^1,25 (specs 3.2).
 * Progression rapide au début, plus lente ensuite, pour que l'écart entre un
 * débutant et un marathonien reste rattrapable.
 */
export function xpToNextLevel(level: number): number {
  return Math.round(RULES.xpBase * level ** RULES.xpExponent);
}

/** XP totale nécessaire pour atteindre `level` depuis le niveau 1. */
export function totalXpForLevel(level: number): number {
  const target = Math.min(Math.max(1, Math.floor(level)), RULES.maxLevel);
  let total = 0;
  for (let n = 1; n < target; n += 1) total += xpToNextLevel(n);
  return total;
}

/** XP maximale utile : au-delà, l'XP n'est plus comptée (niveau maximal atteint). */
export const MAX_TOTAL_XP = totalXpForLevel(RULES.maxLevel);

export interface LevelProgress {
  level: number;
  /** XP acquise dans le niveau courant. */
  xpIntoLevel: number;
  /** XP du niveau courant au suivant ; 0 au niveau maximal. */
  xpForNextLevel: number;
}

/** Niveau correspondant à une XP totale (bornée au niveau maximal). */
export function levelProgress(totalXp: number): LevelProgress {
  let remaining = Math.max(0, Math.floor(totalXp));
  let level = 1;
  while (level < RULES.maxLevel) {
    const needed = xpToNextLevel(level);
    if (remaining < needed) return { level, xpIntoLevel: remaining, xpForNextLevel: needed };
    remaining -= needed;
    level += 1;
  }
  return { level: RULES.maxLevel, xpIntoLevel: 0, xpForNextLevel: 0 };
}

export function levelForXp(totalXp: number): number {
  return levelProgress(totalXp).level;
}

/** Ajoute de l'XP en respectant le plafond du niveau maximal. */
export function addXp(totalXp: number, gained: number): number {
  return Math.min(MAX_TOTAL_XP, Math.max(0, Math.floor(totalXp + gained)));
}
