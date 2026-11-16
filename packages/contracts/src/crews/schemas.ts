import { RULES } from '@runmon/game-core';
import { z } from 'zod';
import { elementTypeSchema } from '../creatures/schemas.js';

export const CrewErrorCode = {
  NotFound: 'CREW_NOT_FOUND',
  NameTaken: 'CREW_NAME_TAKEN',
  /** Le joueur est déjà dans une équipe : il doit la quitter d'abord. */
  AlreadyMember: 'CREW_ALREADY_MEMBER',
  Full: 'CREW_FULL',
  NotMember: 'CREW_NOT_MEMBER',
  /** Le boss de la semaine n'est pas encore vaincu. */
  RaidNotDone: 'CREW_RAID_NOT_DONE',
  /** Action réservée au responsable de l'équipe (403). */
  NotOwner: 'CREW_NOT_OWNER',
  /** Le joueur visé n'est pas dans l'équipe (404). */
  MemberNotFound: 'CREW_MEMBER_NOT_FOUND',
  /** Le responsable ne s'exclut pas lui-même : il quitte l'équipe. */
  CannotExcludeSelf: 'CREW_CANNOT_EXCLUDE_SELF',
  /** Exclu de cette équipe récemment : il ne peut pas encore y revenir. */
  Excluded: 'CREW_EXCLUDED',
} as const;

export const CREW_NAME_MIN = 3;
export const CREW_NAME_MAX = 24;

export const createCrewRequestSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(CREW_NAME_MIN)
      .max(CREW_NAME_MAX)
      .regex(/^[\p{L}\p{N}][\p{L}\p{N} '’-]*$/u, 'Lettres, chiffres, espaces et tirets seulement.'),
    /** Sigle affiché sur la carte : 2 à 4 lettres ou chiffres. */
    tag: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9]{2,4}$/, 'De 2 à 4 lettres ou chiffres.'),
  })
  .meta({ id: 'CreateCrewRequest' });

export const crewSummarySchema = z
  .object({
    id: z.uuid(),
    name: z.string(),
    tag: z.string(),
    memberCount: z.number().int(),
    maxMembers: z.number().int(),
  })
  .meta({ id: 'CrewSummary' });

export const crewMemberSchema = z
  .object({
    /** Identifiant du joueur, pour le défier en duel amical. */
    playerId: z.uuid(),
    displayName: z.string(),
    role: z.enum(['owner', 'member']),
    /** Dégâts au boss de la semaine. */
    raidPoints: z.number().int(),
    isMe: z.boolean(),
  })
  .meta({ id: 'CrewMember' });

/** Boss de la semaine (lundi UTC) : toute l'équipe l'entame, en courant ou en combattant. */
export const crewRaidSchema = z
  .object({
    /** Lundi de la semaine en cours (`AAAA-MM-JJ`). */
    weekStart: z.iso.date(),
    bossType: elementTypeSchema,
    hp: z.number().int(),
    damage: z.number().int(),
    done: z.boolean(),
    /** Le joueur a déjà pris sa récompense cette semaine. */
    claimed: z.boolean(),
    reward: z.object({ foulees: z.number().int(), essences: z.number().int() }),
  })
  .meta({ id: 'CrewRaid' });

export const crewSchema = crewSummarySchema
  .extend({ members: z.array(crewMemberSchema), raid: crewRaidSchema })
  .meta({ id: 'Crew' });

/** L'équipe du joueur ; `null` s'il n'en a pas. */
export const myCrewResponseSchema = z
  .object({ crew: crewSchema.nullable() })
  .meta({ id: 'MyCrewResponse' });

export const listCrewsQuerySchema = z.object({
  search: z.string().trim().max(CREW_NAME_MAX).optional(),
});

/** Les 30 équipes les plus fournies qui ont encore de la place, ou celles dont le nom correspond. */
export const crewListResponseSchema = z
  .object({ items: z.array(crewSummarySchema) })
  .meta({ id: 'CrewListResponse' });

export const crewIdParamsSchema = z.object({ crewId: z.uuid() });
export const crewMemberParamsSchema = z.object({ playerId: z.uuid() });

export const CREW_MAX_MEMBERS = RULES.crew.maxMembers;

export type CreateCrewRequest = z.input<typeof createCrewRequestSchema>;
export type CrewSummary = z.infer<typeof crewSummarySchema>;
export type CrewMember = z.infer<typeof crewMemberSchema>;
export type CrewRaid = z.infer<typeof crewRaidSchema>;
export type Crew = z.infer<typeof crewSchema>;
export type MyCrewResponse = z.infer<typeof myCrewResponseSchema>;
export type ListCrewsQuery = z.output<typeof listCrewsQuerySchema>;
export type CrewListResponse = z.infer<typeof crewListResponseSchema>;
