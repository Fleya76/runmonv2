import type { Duel, LeagueProfile } from '@runmon/contracts';
import { RULES } from '@runmon/game-core';

const MAX = RULES.league.teamSize;

/** « 3 duels classés restants aujourd’hui », ou l'explication une fois le quota atteint. */
export function rankedLeftText(profile: Pick<LeagueProfile, 'rankedLeft'>): string {
  if (profile.rankedLeft === 0) {
    return 'Duels classés du jour terminés : les suivants ne comptent ni pour le classement ni pour les récompenses.';
  }
  return profile.rankedLeft > 1
    ? `${profile.rankedLeft} duels classés restants aujourd’hui.`
    : '1 duel classé restant aujourd’hui.';
}

/** Ce que le joueur doit retenir d'un duel, selon son rôle et l'issue. */
export function duelSummary(duel: Duel): string {
  const points =
    duel.ratingDelta === 0
      ? 'hors classement'
      : `${duel.ratingDelta > 0 ? '+' : ''}${duel.ratingDelta} points`;
  if (duel.result === null) {
    return duel.role === 'attacker'
      ? `Duel en cours contre ${duel.opponentName}.`
      : `${duel.opponentName} défie votre équipe de défense.`;
  }
  if (duel.role === 'attacker') {
    return duel.result === 'won'
      ? `Victoire contre ${duel.opponentName} (${points}).`
      : `Défaite contre ${duel.opponentName} (${points}).`;
  }
  return duel.result === 'won'
    ? `Votre défense a tenu face à ${duel.opponentName} (${points}).`
    : `${duel.opponentName} a battu votre défense (${points}).`;
}

/** Temps restant pour prendre sa revanche, ou `null` si elle n'est pas (plus) possible. */
export function revengeText(duel: Pick<Duel, 'revengeUntil'>, now: Date): string | null {
  if (!duel.revengeUntil) return null;
  const left = new Date(duel.revengeUntil).getTime() - now.getTime();
  if (left <= 0) return null;
  const hours = Math.floor(left / 3_600_000);
  const delay = hours >= 1 ? `${hours} h` : `${Math.max(1, Math.floor(left / 60_000))} min`;
  return `Revanche classée possible encore ${delay}, sans entamer vos duels du jour.`;
}

/** Ajoute ou retire une créature de la sélection, sans dépasser la taille d'équipe. */
export function toggleDefender(selected: readonly string[], id: string): string[] {
  if (selected.includes(id)) return selected.filter((item) => item !== id);
  return selected.length >= MAX ? [...selected] : [...selected, id];
}
