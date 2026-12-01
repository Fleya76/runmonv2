import {
  ELEMENT_TYPES,
  RARITIES,
  ROLES,
  SPECIALTIES,
  STARTER_IDS,
  STAT_KEYS,
} from '@runmon/game-core';
import { z } from 'zod';
import { nullable } from '../common/nullable.js';

export const CreatureErrorCode = {
  NotFound: 'CREATURE_NOT_FOUND',
  TeamFull: 'CREATURE_TEAM_FULL',
  ReserveFull: 'CREATURE_RESERVE_FULL',
  /** La créature active doit rester dans l'équipe. */
  ActiveInReserve: 'CREATURE_ACTIVE_IN_RESERVE',
  /** Seule une créature de l'équipe peut être active. */
  NotInTeam: 'CREATURE_NOT_IN_TEAM',
  CannotEvolve: 'CREATURE_CANNOT_EVOLVE',
  /** Évolution payée en Essences sans en avoir assez. */
  NotEnoughEssences: 'CREATURE_NOT_ENOUGH_ESSENCES',
} as const;

export const PlayerErrorCode = {
  AlreadyOnboarded: 'PLAYER_ALREADY_ONBOARDED',
  /** Le joueur doit d'abord choisir son starter. */
  NotOnboarded: 'PLAYER_NOT_ONBOARDED',
} as const;

export const elementTypeSchema = z.enum(ELEMENT_TYPES).meta({ id: 'ElementType' });
export const raritySchema = z.enum(RARITIES).meta({ id: 'Rarity' });
export const statKeySchema = z.enum(STAT_KEYS).meta({ id: 'StatKey' });

/** Essences par type (ADR 0013) ; un type absent vaut 0. */
export const essencesSchema = z
  .partialRecord(elementTypeSchema, z.number().int().min(0))
  .meta({ id: 'Essences' });

export const statsSchema = z
  .object({
    hp: z.number().int(),
    atk: z.number().int(),
    spd: z.number().int(),
    def: z.number().int(),
  })
  .meta({ id: 'Stats' });

export const evolutionConditionSchema = z
  .object({
    /** Compteur de course concerné (voir `RunMetrics`). */
    metric: z.string(),
    min: z.number(),
    description: z.string(),
  })
  .meta({ id: 'EvolutionCondition' });

export const speciesSchema = z
  .object({
    id: z.string(),
    name: z.string(),
    type: elementTypeSchema,
    rarity: raritySchema,
    stage: z.number().int().min(1),
    lineId: z.string(),
    strongStat: statKeySchema,
    baseStats: statsSchema,
    animal: z.string(),
    habitat: z.string(),
    starter: z.boolean(),
    evolvesTo: z.string().nullable(),
    evolveLevel: z.number().int().nullable(),
    evolveCondition: nullable(evolutionConditionSchema),
    quest: z.string().nullable(),
  })
  .meta({ id: 'Species' });

export const speciesListResponseSchema = z
  .object({
    /** Version des règles de jeu qui ont produit ce catalogue. */
    rulesVersion: z.number().int(),
    items: z.array(speciesSchema),
  })
  .meta({ id: 'SpeciesListResponse' });

/**
 * Bestiaire du joueur (ADR 0030) : identifiants d'espèces, dans l'ordre du catalogue.
 * Les fiches viennent du catalogue embarqué (`@runmon/game-core`) ou de `GET /species`.
 */
export const bestiaryResponseSchema = z
  .object({
    /** Version des règles de jeu qui ont produit ce calcul. */
    rulesVersion: z.number().int(),
    /** Espèces rencontrées ou capturées (contient toujours `caught`). */
    seen: z.array(z.string()),
    /** Espèces possédées, formes précédentes des créatures évoluées comprises. */
    caught: z.array(z.string()),
  })
  .meta({ id: 'BestiaryResponse' });

export const creatureLocationSchema = z.enum(['team', 'reserve']).meta({ id: 'CreatureLocation' });

export const runMetricsSchema = z
  .object({
    runs: z.number().int(),
    distanceM: z.number().int(),
    rainDistanceM: z.number().int(),
    heatDistanceM: z.number().int(),
    trailDistanceM: z.number().int(),
    elevationGainM: z.number().int(),
    stormRuns: z.number().int(),
    windyRuns: z.number().int(),
    nightRuns: z.number().int(),
    longRuns: z.number().int(),
    groupRuns: z.number().int(),
  })
  .meta({ id: 'RunMetrics' });

export const creatureSchema = z
  .object({
    id: z.uuid(),
    speciesId: z.string(),
    level: z.number().int().min(1),
    /** XP totale (1 XP = 1 mètre couru). */
    xp: z.number().int().min(0),
    xpIntoLevel: z.number().int().min(0),
    /** 0 au niveau maximal. */
    xpForNextLevel: z.number().int().min(0),
    trainingPoints: statsSchema,
    /** Stats effectives, calculées par le serveur. */
    stats: statsSchema,
    location: creatureLocationSchema,
    isActive: z.boolean(),
    /** Rôle de combat de la ligne, avec son passif (ADR 0018). */
    role: z.enum(ROLES),
    /** Ce que ses sorties ont le plus entraîné ; `null` tant qu'aucune stat ne domine. */
    specialty: z.enum(SPECIALTIES).nullable(),
    metrics: runMetricsSchema,
    evolution: z.object({
      canEvolve: z.boolean(),
      toSpeciesId: z.string().nullable(),
      level: z.number().int().nullable(),
      condition: nullable(evolutionConditionSchema),
      /** Avancement de la condition de course, entre 0 et 1 ; `null` au stade final. */
      progress: z.number().min(0).max(1).nullable(),
      /**
       * Prix en Essences pour évoluer sans la condition de course (le niveau reste
       * exigé) ; `null` au stade final.
       */
      essenceCost: z.object({ type: elementTypeSchema, amount: z.number().int() }).nullable(),
    }),
    capturedAt: z.iso.datetime(),
  })
  .meta({ id: 'Creature' });

export const creatureIdParamsSchema = z.object({ creatureId: z.uuid() });

export const listCreaturesQuerySchema = z.object({
  location: creatureLocationSchema.optional(),
});

/** Liste bornée par construction (équipe de 5 + réserve de 30) : pas de pagination. */
export const creatureListResponseSchema = z
  .object({ items: z.array(creatureSchema) })
  .meta({ id: 'CreatureListResponse' });

export const moveCreatureRequestSchema = z
  .object({ location: creatureLocationSchema })
  .meta({ id: 'MoveCreatureRequest' });

/** Corps facultatif de `evolve` : sans lui, seule la condition de course compte. */
export const evolveCreatureRequestSchema = z
  .object({
    /** Payer en Essences si la condition de course n'est pas remplie. */
    useEssences: z.boolean().default(false),
  })
  .meta({ id: 'EvolveCreatureRequest' });

export const playerSchema = z
  .object({
    displayName: z.string(),
    /** Faux tant que le starter n'a pas été choisi. */
    onboarded: z.boolean(),
    activeCreatureId: z.uuid().nullable(),
    teamCount: z.number().int(),
    reserveCount: z.number().int(),
    teamMax: z.number().int(),
    reserveMax: z.number().int(),
    /** Semaines consécutives avec au moins 2 sorties (bonus de drop). */
    streakWeeks: z.number().int().min(0),
    /** Semaines de repos en réserve (0 ou 1, ADR 0035) : la prochaine semaine manquée ne casse pas la série. */
    restWeeks: z.number().int().min(0),
    /** La semaine qui vient de finir a été protégée par une semaine de repos (ADR 0035). */
    restWeekUsed: z.boolean(),
    /** Sorties acceptées cette semaine (lundi UTC) : une semaine compte pour la série dès 2 sorties. */
    runsThisWeek: z.number().int().min(0),
    /** Jours de repos qu'une sortie commencée maintenant ferait valoir (bonus d'XP, ADR 0013). */
    restDays: z.number().int().min(0),
    totals: z.object({
      activities: z.number().int(),
      distanceM: z.number().int(),
    }),
    essences: essencesSchema,
    /** Foulées : la monnaie du jeu. */
    foulees: z.number().int().min(0),
    /** XP gagnée sans courir aujourd'hui (jour UTC), et son plafond quotidien. */
    homeXp: z.object({ today: z.number().int().min(0), cap: z.number().int() }),
    /**
     * Mesure de rétention acceptée (ADR 0031) : `null` tant que la question n'a pas été
     * posée. Seuls les jours d'ouverture de l'app sont comptés, jamais la position.
     */
    analyticsConsent: z.boolean().nullable(),
  })
  .meta({ id: 'Player' });

export const updateAnalyticsConsentRequestSchema = z
  .object({ enabled: z.boolean() })
  .meta({ id: 'UpdateAnalyticsConsentRequest' });

export const chooseStarterRequestSchema = z
  .object({ speciesId: z.enum(STARTER_IDS) })
  .meta({ id: 'ChooseStarterRequest' });

export type ElementTypeDto = z.infer<typeof elementTypeSchema>;
export type UpdateAnalyticsConsentRequest = z.infer<typeof updateAnalyticsConsentRequestSchema>;
export type Species = z.infer<typeof speciesSchema>;
export type SpeciesListResponse = z.infer<typeof speciesListResponseSchema>;
export type BestiaryResponse = z.infer<typeof bestiaryResponseSchema>;
export type CreatureLocation = z.infer<typeof creatureLocationSchema>;
export type Creature = z.infer<typeof creatureSchema>;
export type CreatureListResponse = z.infer<typeof creatureListResponseSchema>;
export type ListCreaturesQuery = z.output<typeof listCreaturesQuerySchema>;
export type MoveCreatureRequest = z.infer<typeof moveCreatureRequestSchema>;
export type EvolveCreatureRequest = z.input<typeof evolveCreatureRequestSchema>;
export type EssencesDto = z.infer<typeof essencesSchema>;
export type Player = z.infer<typeof playerSchema>;
export type ChooseStarterRequest = z.infer<typeof chooseStarterRequestSchema>;

/** Ce qu'on montre de la créature active d'un autre joueur (équipe, duels). */
export const creaturePreviewSchema = z
  .object({ speciesId: z.string(), level: z.number().int() })
  .meta({ id: 'CreaturePreview' });

export type CreaturePreview = z.infer<typeof creaturePreviewSchema>;
