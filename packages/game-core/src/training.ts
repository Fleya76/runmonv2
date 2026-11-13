import { type RunContext } from './activity/run-context.js';
import { RULES } from './rules.js';
import { STAT_KEYS, type Stats, ZERO_STATS } from './stats.js';

/**
 * Poids de chaque stat selon le profil de la sortie (specs 3.1) :
 * - PV : toute distance, doublé au-delà de 15 km ;
 * - ATQ : dénivelé (20 m de D+ par km donne le poids maximal) ;
 * - VIT : allure (6:00/km → 1, 5:00/km ou plus vite → 2) ;
 * - DEF : régularité (sorties des 7 derniers jours, celle-ci comprise).
 */
export function trainingWeights(context: RunContext, runsLast7Days: number): Stats {
  const km = context.distanceM / 1000;
  const paceSPerKm = km > 0 ? context.durationS / km : Infinity;
  const clamp = (value: number) => Math.min(2, Math.max(0, value));
  return {
    hp: context.distanceM > RULES.categories.enduranceMinDistanceM ? 2 : 1,
    atk: km > 0 ? clamp(context.elevationGainM / km / 10) : 0,
    spd: context.kind === 'run' ? clamp((420 - paceSPerKm) / 60) : 0,
    def: clamp(runsLast7Days / 2),
  };
}

/**
 * Points d'entraînement gagnés : 1 par kilomètre complet, répartis selon les
 * poids (méthode du plus fort reste, pour un total exact).
 */
export function trainingPointsFor(context: RunContext, runsLast7Days: number): Stats {
  const budget = Math.floor(context.distanceM / 1000);
  const weights = trainingWeights(context, runsLast7Days);
  const totalWeight = STAT_KEYS.reduce((sum, key) => sum + weights[key], 0);
  if (budget <= 0 || totalWeight <= 0) return { ...ZERO_STATS };

  const exact = STAT_KEYS.map((key) => ({ key, value: (budget * weights[key]) / totalWeight }));
  const points: Stats = { ...ZERO_STATS };
  for (const { key, value } of exact) points[key] = Math.floor(value);
  let left = budget - STAT_KEYS.reduce((sum, key) => sum + points[key], 0);
  const byRemainder = [...exact].sort(
    (a, b) => b.value - Math.floor(b.value) - (a.value - Math.floor(a.value)),
  );
  for (const { key } of byRemainder) {
    if (left <= 0) break;
    points[key] += 1;
    left -= 1;
  }
  return points;
}
