import { type LeagueDivision, leagueDivision } from './league.js';
import { RULES } from './rules.js';
import { SPECIES, type SpeciesDefinition } from './species.js';
import { weekIndex } from './streak.js';

const S = RULES.season;
const WEEK_MS = 7 * 24 * 3600 * 1000;
/** Le 5 janvier 1970 était un lundi : origine des semaines (voir `weekIndex`). */
const MONDAY_EPOCH_MS = 4 * 24 * 3600 * 1000;

/** Numéro de la saison d'un instant : des blocs de 8 semaines, du lundi (UTC). */
export function seasonIndex(timestampMs: number): number {
  return Math.floor(weekIndex(timestampMs) / S.weeks);
}

export function seasonStartMs(season: number): number {
  return MONDAY_EPOCH_MS + season * S.weeks * WEEK_MS;
}

export function seasonEndMs(season: number): number {
  return seasonStartMs(season + 1);
}

/**
 * Classement de départ d'une nouvelle saison : la moitié de l'écart au
 * classement initial est gardée. Les meilleurs repartent devant, sans être hors d'atteinte.
 */
export function seasonSoftReset(rating: number): number {
  const start = RULES.league.startRating;
  return Math.round(start + (rating - start) * S.ratingKept);
}

/** Foulées de fin de saison, selon la division atteinte. */
export function seasonReward(rating: number): { division: LeagueDivision; foulees: number } {
  const division = leagueDivision(rating);
  return { division, foulees: S.rewards[division.id] };
}

const LEGENDARIES = SPECIES.filter((species) => species.rarity === 'legendary');

/** Légendaire de la saison : ils tournent, un par saison. */
export function seasonLegendary(season: number): SpeciesDefinition {
  const index = ((season % LEGENDARIES.length) + LEGENDARIES.length) % LEGENDARIES.length;
  const species = LEGENDARIES[index];
  if (!species) throw new Error('Aucun légendaire dans le Bestiaire');
  return species;
}

/**
 * Points de la quête du légendaire (ADR 0020) : 1 par km couru, 2 par duel ou
 * assaut gagné dans la saison. Coureurs et joueurs à distance y arrivent tous les deux.
 */
export function legendaryQuestPoints(season: { distanceM: number; wins: number }): number {
  return Math.floor(season.distanceM / 1000) * S.legendary.perKm + season.wins * S.legendary.perWin;
}

export function legendaryQuestDone(points: number): boolean {
  return points >= S.legendary.target;
}
