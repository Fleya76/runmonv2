import type { Season } from '@runmon/contracts';
import { findSpecies, RULES, seasonSoftReset } from '@runmon/game-core';
import { gameVocabulary } from '../../shared/i18n/game';
import { pick } from '../../shared/i18n/messages';
import { formatNumber } from '../../shared/lib/format';
import { seasonMessages } from './i18n';

const DAY_MS = 24 * 3600 * 1000;

/** « encore 12 jours », « dernier jour ». */
export function seasonTimeLeft(season: Pick<Season, 'endsAt'>, nowMs: number): string {
  const t = pick(seasonMessages);
  const days = Math.ceil((Date.parse(season.endsAt) - nowMs) / DAY_MS);
  if (days <= 1) return t.lastDay;
  return t.daysLeft(days);
}

export function legendaryName(season: Pick<Season, 'legendary'>): string {
  return findSpecies(season.legendary.speciesId)?.name ?? pick(seasonMessages).legendary;
}

/** Où en est la quête du légendaire de la saison. */
export function legendaryText(season: Pick<Season, 'legendary'>): string {
  const t = pick(seasonMessages);
  const name = legendaryName(season);
  const { points, target, done, claimed } = season.legendary;
  if (claimed) return t.claimed(name);
  if (done) return t.done(name);
  return t.progress(name, points, target);
}

/** Récompense de la saison de ligue précédente. */
export function lastSeasonText(last: NonNullable<Season['lastSeason']>): string {
  const t = pick(seasonMessages);
  const division = gameVocabulary().divisions[last.division];
  return last.claimed ? t.lastClaimed(division) : t.lastToClaim(division, last.foulees);
}

/**
 * Ce que devient la cote à la nouvelle saison, avec un exemple chiffré plutôt
 * qu'une proportion abstraite (« la moitié de votre avance »).
 */
export function seasonResetText(): string {
  const start = RULES.league.startRating;
  const example = start + 400;
  return pick(seasonMessages).reset(
    formatNumber(start),
    formatNumber(example),
    formatNumber(seasonSoftReset(example)),
  );
}
