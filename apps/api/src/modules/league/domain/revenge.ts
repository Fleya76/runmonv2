import { RULES } from '@runmon/game-core';

const WINDOW_MS = RULES.league.revengeWindowH * 3600 * 1000;

/** Ce qu'il faut savoir d'un duel pour décider d'une revanche (ADR 0024). */
export interface RevengeFacts {
  defenderId: string;
  ranked: boolean;
  /** Issue pour l'attaquant. */
  result: 'won' | 'lost' | null;
  resolvedAt: Date | null;
  /** Ce duel est lui-même une revanche. */
  revengeOfId: string | null;
  /** Une revanche a déjà été lancée contre ce duel. */
  revengeTaken: boolean;
}

/**
 * Jusqu'à quand `playerId` peut prendre sa revanche sur ce duel, ou `null`.
 * Seul le défenseur battu d'un duel classé y a droit, une fois, pendant
 * `revengeWindowH`. Pas de revanche d'une revanche : sinon deux joueurs
 * enchaîneraient des duels classés hors quota.
 */
export function revengeDeadline(duel: RevengeFacts, playerId: string, now: Date): Date | null {
  if (duel.defenderId !== playerId || !duel.ranked || duel.result !== 'won') return null;
  if (!duel.resolvedAt || duel.revengeOfId !== null || duel.revengeTaken) return null;
  const until = new Date(duel.resolvedAt.getTime() + WINDOW_MS);
  return until.getTime() > now.getTime() ? until : null;
}
