import { type CreatureState } from './creature.js';
import { RULES } from './rules.js';
import { totalXpForLevel } from './xp.js';

/**
 * Créature ramenée au niveau de la ligue (ADR 0014) : en duel classé, le temps
 * passé à courir ne donne pas une créature plus forte. Espèce, points
 * d'entraînement et capacités apprises sont conservés.
 */
export function leagueCreature<T extends CreatureState>(creature: T): T {
  return { ...creature, xp: totalXpForLevel(RULES.league.level) };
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
