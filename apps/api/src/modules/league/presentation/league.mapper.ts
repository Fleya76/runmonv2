import type { Duel, LeagueProfile } from '@runmon/contracts';
import { leagueDivision, RULES } from '@runmon/game-core';
import type { LeagueProfileView } from '../application/league.service.js';
import { revengeDeadline } from '../domain/revenge.js';
import { type DuelRecord, revengeFacts } from '../infrastructure/league.repository.js';

export function toLeagueProfileDto(profile: LeagueProfileView): LeagueProfile {
  return {
    rating: profile.rating,
    division: leagueDivision(profile.rating).id,
    wins: profile.wins,
    losses: profile.losses,
    rankedLeft: profile.rankedLeft,
    level: RULES.league.level,
    defense: { creatureIds: profile.defenseCreatureIds, aiProfile: profile.aiProfile },
  };
}

/** Un duel, du point de vue de `viewerId` (attaquant ou défenseur). */
export function toDuelDto(duel: DuelRecord, viewerId: string, now = new Date()): Duel {
  const attacking = duel.attackerId === viewerId;
  const flipped = duel.result === 'won' ? 'lost' : 'won';
  return {
    id: duel.id,
    role: attacking ? 'attacker' : 'defender',
    ranked: duel.ranked,
    result: duel.result === null ? null : attacking ? duel.result : flipped,
    ratingDelta: attacking ? duel.ratingDelta : -duel.ratingDelta,
    opponentName: attacking ? duel.defender.displayName : duel.attacker.displayName,
    opponentCreature: (attacking ? duel.defender : duel.attacker).creatures[0] ?? null,
    opponentRating: attacking ? duel.defenderRating : duel.attackerRating,
    // Le défenseur ne voit le combat qu'une fois terminé.
    battleId: attacking || duel.result !== null ? (duel.battle?.id ?? null) : null,
    createdAt: duel.createdAt.toISOString(),
    isRevenge: duel.revengeOfId !== null,
    revengeUntil: revengeDeadline(revengeFacts(duel), viewerId, now)?.toISOString() ?? null,
  };
}
