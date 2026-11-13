/**
 * Règles de composition de l'équipe et de la réserve (specs 3.5), indépendantes
 * de Nest et de Prisma. Les compteurs sont lus sous le verrou du joueur.
 */
import { RULES } from '@runmon/game-core';

export type Location = 'team' | 'reserve';

export interface TeamCounts {
  team: number;
  reserve: number;
}

export type TeamViolation = 'TEAM_FULL' | 'RESERVE_FULL' | 'ACTIVE_IN_RESERVE' | 'NOT_IN_TEAM';

export type TeamDecision = { ok: true } | { ok: false; violation: TeamViolation };

/** Place disponible pour accueillir une nouvelle créature (capture ou starter). */
export function decideAdd(target: Location, counts: TeamCounts): TeamDecision {
  if (target === 'team' && counts.team >= RULES.team.max) {
    return { ok: false, violation: 'TEAM_FULL' };
  }
  if (target === 'reserve' && counts.reserve >= RULES.reserve.max) {
    return { ok: false, violation: 'RESERVE_FULL' };
  }
  return { ok: true };
}

/** Déplacement d'une créature existante ; la créature active reste dans l'équipe. */
export function decideMove(
  creature: { location: Location; isActive: boolean },
  target: Location,
  counts: TeamCounts,
): TeamDecision {
  if (creature.location === target) return { ok: true };
  if (creature.isActive && target === 'reserve') {
    return { ok: false, violation: 'ACTIVE_IN_RESERVE' };
  }
  return decideAdd(target, counts);
}

export function decideActivate(creature: { location: Location }): TeamDecision {
  return creature.location === 'team' ? { ok: true } : { ok: false, violation: 'NOT_IN_TEAM' };
}
