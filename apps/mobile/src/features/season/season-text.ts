import type { Season } from '@runmon/contracts';
import { findSpecies, LEAGUE_DIVISIONS } from '@runmon/game-core';

const DAY_MS = 24 * 3600 * 1000;

/** « encore 12 jours », « dernier jour ». */
export function seasonTimeLeft(season: Pick<Season, 'endsAt'>, nowMs: number): string {
  const days = Math.ceil((Date.parse(season.endsAt) - nowMs) / DAY_MS);
  if (days <= 1) return 'dernier jour';
  return `encore ${days} jours`;
}

export function legendaryName(season: Pick<Season, 'legendary'>): string {
  return findSpecies(season.legendary.speciesId)?.name ?? 'Légendaire';
}

/** Où en est la quête du légendaire de la saison. */
export function legendaryText(season: Pick<Season, 'legendary'>): string {
  const name = legendaryName(season);
  const { points, target, done, claimed } = season.legendary;
  if (claimed) return `${name} a rejoint vos créatures.`;
  if (done) return `Quête terminée : ${name} vous attend.`;
  return `${name} : ${points} / ${target} points. 1 point par km couru, 2 par duel ou assaut gagné.`;
}

/** Récompense de la saison de ligue précédente. */
export function lastSeasonText(last: NonNullable<Season['lastSeason']>): string {
  const division = LEAGUE_DIVISIONS.find((item) => item.id === last.division)?.name ?? '';
  return last.claimed
    ? `Saison précédente : division ${division}, récompense reçue.`
    : `Saison précédente terminée en division ${division} : ${last.foulees} Foulées à prendre.`;
}
