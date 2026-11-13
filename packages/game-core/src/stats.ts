import { RULES } from './rules.js';

export const STAT_KEYS = ['hp', 'atk', 'spd', 'def'] as const;
export type StatKey = (typeof STAT_KEYS)[number];
export type Stats = Record<StatKey, number>;

/** Libellés courts affichés (specs 3.1) et ce qui nourrit chaque stat. */
export const STAT_LABELS: Record<StatKey, { short: string; name: string; fedBy: string }> = {
  hp: { short: 'PV', name: 'Endurance', fedBy: 'Distance totale, sorties de plus de 15 km' },
  atk: { short: 'ATQ', name: 'Force', fedBy: 'Dénivelé positif' },
  spd: { short: 'VIT', name: 'Vitesse', fedBy: 'Allure, fractionné' },
  def: { short: 'DEF', name: 'Régularité', fedBy: 'Nombre de sorties par semaine' },
};

export const ZERO_STATS: Stats = { hp: 0, atk: 0, spd: 0, def: 0 };

/**
 * Stat effective : `base × (1 + 0,04 × (niveau − 1)) + points d'entraînement` (specs 3.1).
 * Deux créatures de même espèce et même niveau diffèrent par leurs PE, donc
 * par la façon dont leur dresseur court.
 */
export function computeStats(base: Stats, level: number, trainingPoints: Stats): Stats {
  const growth = 1 + RULES.statGrowthPerLevel * (level - 1);
  const stat = (key: StatKey) => Math.floor(base[key] * growth) + trainingPoints[key];
  return { hp: stat('hp'), atk: stat('atk'), spd: stat('spd'), def: stat('def') };
}

/** Plafond de PE par stat : 1 par niveau, pour qu'un seul style de course n'écrase pas tout. */
export function trainingPointCap(level: number): number {
  return level;
}

/** Ajoute des PE en respectant le plafond par stat ; le surplus est perdu. */
export function addTrainingPoints(current: Stats, gained: Stats, level: number): Stats {
  const cap = trainingPointCap(level);
  const add = (key: StatKey) => Math.min(cap, current[key] + Math.max(0, gained[key]));
  return { hp: add('hp'), atk: add('atk'), spd: add('spd'), def: add('def') };
}

export function sumStats(stats: Stats): number {
  return stats.hp + stats.atk + stats.spd + stats.def;
}
