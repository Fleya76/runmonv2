import type { Duel, LeagueProfile } from '@runmon/contracts';
import { RULES } from '@runmon/game-core';
import { pick } from '../../shared/i18n/messages';
import { leagueMessages } from './i18n';

const MAX = RULES.league.teamSize;

/** « 3 duels classés restants aujourd’hui », ou l'explication une fois le quota atteint. */
export function rankedLeftText(profile: Pick<LeagueProfile, 'rankedLeft'>): string {
  const t = pick(leagueMessages);
  return profile.rankedLeft === 0 ? t.rankedDone : t.rankedLeft(profile.rankedLeft);
}

/** Ce que le joueur doit retenir d'un duel, selon son rôle et l'issue. */
export function duelSummary(duel: Duel): string {
  const t = pick(leagueMessages);
  const name = duel.opponentName;
  const points =
    duel.ratingDelta === 0
      ? t.unranked
      : t.points(`${duel.ratingDelta > 0 ? '+' : ''}${duel.ratingDelta}`);
  if (duel.result === null) {
    return duel.role === 'attacker' ? t.ongoing(name) : t.challenged(name);
  }
  if (duel.role === 'attacker') {
    return duel.result === 'won' ? t.won(name, points) : t.lost(name, points);
  }
  return duel.result === 'won' ? t.defenseHeld(name, points) : t.defenseBeaten(name, points);
}

/** Temps restant pour prendre sa revanche, ou `null` si elle n'est pas (plus) possible. */
export function revengeText(duel: Pick<Duel, 'revengeUntil'>, now: Date): string | null {
  if (!duel.revengeUntil) return null;
  const left = new Date(duel.revengeUntil).getTime() - now.getTime();
  if (left <= 0) return null;
  const hours = Math.floor(left / 3_600_000);
  const delay = hours >= 1 ? `${hours} h` : `${Math.max(1, Math.floor(left / 60_000))} min`;
  return pick(leagueMessages).revengeLeft(delay);
}

/** Ajoute ou retire une créature de la sélection, sans dépasser la taille d'équipe. */
export function toggleDefender(selected: readonly string[], id: string): string[] {
  if (selected.includes(id)) return selected.filter((item) => item !== id);
  return selected.length >= MAX ? [...selected] : [...selected, id];
}
