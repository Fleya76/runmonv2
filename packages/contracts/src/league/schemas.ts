import { LEAGUE_DIVISION_IDS, RULES } from '@runmon/game-core';
import { z } from 'zod';
import { nullable } from '../common/nullable.js';
import { creaturePreviewSchema } from '../creatures/schemas.js';
import { aiProfileSchema } from '../territories/schemas.js';

export const LeagueErrorCode = {
  /** Aucun autre joueur à affronter pour l'instant. */
  NoOpponent: 'LEAGUE_NO_OPPONENT',
  /** Équipe vide, en double, ou créature qui n'est pas au joueur. */
  InvalidTeam: 'LEAGUE_INVALID_TEAM',
  /** Un défi ne vise qu'un autre membre de son équipe. */
  InvalidOpponent: 'LEAGUE_INVALID_OPPONENT',
  /** Duel inconnu, ou dont le joueur n'était pas le défenseur (404). */
  DuelNotFound: 'LEAGUE_DUEL_NOT_FOUND',
  /** Revanche impossible : défense tenue, duel non classé, délai passé ou déjà prise. */
  RevengeUnavailable: 'LEAGUE_REVENGE_UNAVAILABLE',
} as const;

export const leagueDivisionSchema = z.enum(LEAGUE_DIVISION_IDS).meta({ id: 'LeagueDivision' });

const teamIdsSchema = z.array(z.uuid()).min(1).max(RULES.league.teamSize);

export const leagueProfileSchema = z
  .object({
    rating: z.number().int(),
    division: leagueDivisionSchema,
    wins: z.number().int(),
    losses: z.number().int(),
    /** Duels classés encore disponibles aujourd'hui (jour UTC). */
    rankedLeft: z.number().int().min(0),
    /** Niveau auquel toutes les créatures sont ramenées en duel. */
    level: z.number().int(),
    defense: z.object({
      /**
       * Équipe que les autres joueurs affrontent, jouée par l'IA. Vide : les
       * premières créatures de l'équipe du joueur défendent.
       */
      creatureIds: z.array(z.uuid()),
      aiProfile: aiProfileSchema,
    }),
  })
  .meta({ id: 'LeagueProfile' });

export const updateLeagueDefenseRequestSchema = z
  .object({ creatureIds: teamIdsSchema, aiProfile: aiProfileSchema })
  .meta({ id: 'UpdateLeagueDefenseRequest' });

export const startDuelRequestSchema = z
  .object({
    /** Créatures engagées, dans l'ordre ; par défaut, les premières de l'équipe. */
    creatureIds: teamIdsSchema.optional(),
    /**
     * Défi amical : un membre de son équipe, dont on affronte l'équipe de défense. Hors
     * classement, sans récompense. Absent : le serveur choisit un adversaire de ligue.
     */
    opponentId: z.uuid().optional(),
    /**
     * Revanche : un duel classé perdu en défense, dont on attaque l'auteur. Hors quota du
     * jour, une fois par duel, pendant 24 h. Exclusif de `opponentId`.
     */
    revengeOf: z.uuid().optional(),
  })
  .refine((request) => !(request.opponentId && request.revengeOf), {
    message: 'Un défi ou une revanche, pas les deux.',
    path: ['revengeOf'],
  })
  .meta({ id: 'StartDuelRequest' });

export const duelSchema = z
  .object({
    id: z.uuid(),
    /** Du point de vue du joueur : il a attaqué, ou son équipe de défense a été défiée. */
    role: z.enum(['attacker', 'defender']),
    /** Faux au-delà du quota quotidien : ni classement ni récompense. */
    ranked: z.boolean(),
    /** Issue pour le joueur ; `null` tant que le duel n'est pas terminé. */
    result: z.enum(['won', 'lost']).nullable(),
    /** Points de classement gagnés ou perdus par le joueur. */
    ratingDelta: z.number().int(),
    opponentName: z.string(),
    /** Créature active de l'adversaire ; `null` s'il n'en a pas. */
    opponentCreature: nullable(creaturePreviewSchema),
    opponentRating: z.number().int(),
    /** Combat du duel : à jouer pour l'attaquant, à revoir une fois terminé pour le défenseur. */
    battleId: z.uuid().nullable(),
    createdAt: z.iso.datetime(),
    /** Ce duel est une revanche (lancée par le défenseur battu d'un duel précédent). */
    isRevenge: z.boolean(),
    /**
     * Défense perdue en duel classé : revanche possible jusqu'à cette date. `null` sinon
     * (défense tenue, attaque, délai passé, revanche déjà prise).
     */
    revengeUntil: z.iso.datetime().nullable(),
  })
  .meta({ id: 'Duel' });

/** Les 30 derniers duels du joueur, en attaque comme en défense. */
export const duelListResponseSchema = z
  .object({ items: z.array(duelSchema) })
  .meta({ id: 'DuelListResponse' });

export type LeagueProfile = z.infer<typeof leagueProfileSchema>;
export type UpdateLeagueDefenseRequest = z.infer<typeof updateLeagueDefenseRequestSchema>;
export type StartDuelRequest = z.infer<typeof startDuelRequestSchema>;
export type Duel = z.infer<typeof duelSchema>;
export type DuelListResponse = z.infer<typeof duelListResponseSchema>;
