import { type BattleCreatureInput } from './battle/state.js';
import { BASE_MOVE_ID, typeMovesOf } from './battle/moves.js';
import { type CreatureState } from './creature.js';
import { RULES } from './rules.js';
import { getSpecies } from './species.js';
import { computeStats, STAT_KEYS, type Stats } from './stats.js';
import { totalXpForLevel } from './xp.js';

/**
 * Créature ramenée au niveau de la ligue (ADR 0014) : en duel classé, le temps
 * passé à courir ne donne pas une créature plus forte. Espèce, points
 * d'entraînement et capacités apprises sont conservés.
 */
export function leagueCreature<T extends CreatureState>(creature: T): T {
  return { ...creature, xp: totalXpForLevel(RULES.league.level) };
}

/**
 * Créature de duel de ligue, vraiment égalisée (règles v6, ADR 0032) : niveau 40,
 * stats de base ramenées au même total quel que soit le stade d'évolution, points
 * d'entraînement répartis sur un budget fixe selon le profil de la créature, et
 * toutes les capacités de son type. Ce qui compte : l'espèce (type, stat forte,
 * rôle), la composition de l'équipe et les choix en combat ; jamais les km courus.
 */
export function leagueBattleCreature(id: string, creature: CreatureState): BattleCreatureInput {
  const L = RULES.league;
  const species = getSpecies(creature.speciesId);
  const baseTotal = STAT_KEYS.reduce((sum, key) => sum + species.baseStats[key], 0);
  const base = scaleToTotal(species.baseStats, baseTotal > 0 ? baseTotal : 1, L.baseTotal);
  const points = trainingProfile(creature.trainingPoints, L.trainingBudget);
  const moves = typeMovesOf(species.type);
  return {
    id,
    speciesId: creature.speciesId,
    level: L.level,
    stats: computeStats(base, L.level, points),
    moves: [BASE_MOVE_ID, moves.type.id, moves.support.id, moves.signature.id],
  };
}

/** Stats proportionnelles à `stats`, de total `target` (plus fort reste, total exact). */
function scaleToTotal(stats: Stats, total: number, target: number): Stats {
  const exact = STAT_KEYS.map((key) => ({ key, value: (stats[key] * target) / total }));
  const scaled: Stats = { hp: 0, atk: 0, spd: 0, def: 0 };
  for (const { key, value } of exact) scaled[key] = Math.floor(value);
  let left = target - STAT_KEYS.reduce((sum, key) => sum + scaled[key], 0);
  const byRemainder = [...exact].sort(
    (a, b) => b.value - Math.floor(b.value) - (a.value - Math.floor(a.value)),
  );
  for (const { key } of byRemainder) {
    if (left <= 0) break;
    scaled[key] += 1;
    left -= 1;
  }
  return scaled;
}

/** Budget de points d'entraînement réparti selon le profil ; à parts égales sans entraînement. */
function trainingProfile(points: Stats, budget: number): Stats {
  const total = STAT_KEYS.reduce((sum, key) => sum + Math.max(0, points[key]), 0);
  if (total === 0) return scaleToTotal({ hp: 1, atk: 1, spd: 1, def: 1 }, 4, budget);
  return scaleToTotal(
    {
      hp: Math.max(0, points.hp),
      atk: Math.max(0, points.atk),
      spd: Math.max(0, points.spd),
      def: Math.max(0, points.def),
    },
    total,
    budget,
  );
}

/** Probabilité de victoire attendue de `rating` contre `opponent` (Elo). */
export function eloExpected(rating: number, opponent: number): number {
  return 1 / (1 + 10 ** ((opponent - rating) / 400));
}

/**
 * Points gagnés (victoire) ou perdus (défaite) par l'attaquant ; le défenseur
 * reçoit l'opposé. Toujours au moins 1 point en jeu.
 */
export function eloDelta(rating: number, opponent: number, won: boolean): number {
  const delta = Math.round(RULES.league.kFactor * ((won ? 1 : 0) - eloExpected(rating, opponent)));
  return won ? Math.max(1, delta) : Math.min(-1, delta);
}

export interface LeagueDivision {
  id: 'bronze' | 'silver' | 'gold' | 'platinum' | 'master';
  name: string;
  minRating: number;
}

export const LEAGUE_DIVISIONS: readonly LeagueDivision[] = [
  { id: 'bronze', name: 'Bronze', minRating: 0 },
  { id: 'silver', name: 'Argent', minRating: 1100 },
  { id: 'gold', name: 'Or', minRating: 1250 },
  { id: 'platinum', name: 'Platine', minRating: 1400 },
  { id: 'master', name: 'Maître', minRating: 1600 },
];

export const LEAGUE_DIVISION_IDS = ['bronze', 'silver', 'gold', 'platinum', 'master'] as const;

export function leagueDivision(rating: number): LeagueDivision {
  let current: LeagueDivision = { id: 'bronze', name: 'Bronze', minRating: 0 };
  for (const division of LEAGUE_DIVISIONS) {
    if (rating >= division.minRating) current = division;
  }
  return current;
}
