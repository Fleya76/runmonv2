import { TERRAIN_TAGS } from '@runmon/game-core';
import { z } from 'zod';
import { nullable } from '../common/nullable.js';
import {
  creatureSchema,
  elementTypeSchema,
  essencesSchema,
  statsSchema,
} from '../creatures/schemas.js';
import { territoryOutcomeSchema } from '../territories/schemas.js';

export const ActivityErrorCode = {
  NotFound: 'ACTIVITY_NOT_FOUND',
  /** Sortie (enregistrée ou importée) de plus de 30 jours, ou datée dans le futur. */
  ImportOutOfRange: 'ACTIVITY_IMPORT_OUT_OF_RANGE',
} as const;

export const DropErrorCode = {
  NotFound: 'DROP_NOT_FOUND',
  AlreadyResolved: 'DROP_ALREADY_RESOLVED',
  /** Garder une créature demande de l'avoir capturée en combat. */
  NotCaptured: 'DROP_NOT_CAPTURED',
} as const;

/** 20 000 points : plus de 10 h à un point toutes les 2 s. */
export const ACTIVITY_MAX_POINTS = 20_000;
export const ACTIVITIES_PAGE_MAX = 100;

export const activityKindSchema = z.enum(['run', 'walk']).meta({ id: 'ActivityKind' });
export const activitySourceSchema = z
  .enum(['app', 'strava', 'garmin', 'gpx'])
  .meta({ id: 'ActivitySource' });
export const activityStatusSchema = z
  .enum(['accepted', 'rejected', 'duplicate'])
  .meta({ id: 'ActivityStatus' });

export const trackPointSchema = z
  .object({
    lat: z.number().min(-90).max(90),
    lon: z.number().min(-180).max(180),
    /** Horodatage en millisecondes depuis l'époque Unix. */
    t: z.number().int().positive(),
    alt: z.number().min(-500).max(9_000).nullable().optional(),
    accuracy: z.number().min(0).nullable().optional(),
  })
  .meta({ id: 'TrackPoint' });

export const ACTIVITY_MAX_PAUSES = 200;

export const trackPauseSchema = z
  .object({
    from: z.number().int().positive(),
    to: z.number().int().positive(),
  })
  .refine((pause) => pause.to > pause.from, { message: 'Une pause finit après son début.' })
  .meta({ id: 'TrackPause' });

export const createActivityRequestSchema = z
  .object({
    /**
     * Identifiant généré par l'application pour cette sortie. Renvoyer la même
     * sortie (réseau coupé, nouvelle tentative) ne la compte qu'une fois.
     */
    clientId: z.uuid(),
    kind: activityKindSchema,
    points: z.array(trackPointSchema).min(2).max(ACTIVITY_MAX_POINTS),
    /**
     * `app` (défaut) : enregistrée par le GPS de l'application. `gpx` : trace importée
     * d'un fichier ; elle ne capture pas de territoire.
     */
    source: z.enum(['app', 'gpx']).default('app'),
    /**
     * Pauses de la sortie (millisecondes depuis l'époque Unix). Leur durée est retirée
     * de la durée de la sortie et le chemin fait pendant une pause ne compte pas. Une
     * pause qui contient des points GPS est ignorée. Absent des anciennes versions.
     */
    pauses: z.array(trackPauseSchema).max(ACTIVITY_MAX_PAUSES).optional(),
  })
  .meta({ id: 'CreateActivityRequest' });

export const weatherSchema = z
  .object({
    condition: z.enum(['clear', 'cloudy', 'fog', 'rain', 'snow', 'storm']),
    temperatureC: z.number(),
    windKmh: z.number(),
  })
  .meta({ id: 'Weather' });

export const activitySchema = z
  .object({
    id: z.uuid(),
    source: activitySourceSchema,
    kind: activityKindSchema,
    status: activityStatusSchema,
    /** Raison du refus (`MOSTLY_TOO_FAST`, `TOO_FEW_POINTS`) ou du doublon. */
    statusReason: z.string().nullable(),
    startedAt: z.iso.datetime(),
    endedAt: z.iso.datetime(),
    durationS: z.number().int(),
    /** Distance validée par le serveur (segments suspects exclus). */
    distanceM: z.number().int(),
    elevationGainM: z.number().int(),
    /** XP réellement créditée (plafond quotidien appliqué). */
    creditedXp: z.number().int(),
    categories: z.array(elementTypeSchema),
    /** Milieux traversés (forêt, parc, eau…) ; vide si le service de terrain est coupé. */
    terrain: z.array(z.enum(TERRAIN_TAGS)),
    weather: nullable(weatherSchema),
    /** Tracé validé, encodé en polyline (précision 5). */
    polyline: z.string(),
    createdAt: z.iso.datetime(),
  })
  .meta({ id: 'Activity' });

export const creatureGainSchema = z
  .object({
    creatureId: z.uuid(),
    xp: z.number().int(),
    levelBefore: z.number().int(),
    levelAfter: z.number().int(),
    trainingPoints: statsSchema,
  })
  .meta({ id: 'CreatureGain' });

/**
 * `pending` : à affronter ; `captured` : capturée, à placer en équipe ou en
 * réserve ; `kept` / `released` : décision prise ; `fled` : combat perdu, fui
 * ou capture ratée, la créature est partie.
 */
export const dropStatusSchema = z
  .enum(['pending', 'captured', 'kept', 'released', 'fled'])
  .meta({ id: 'DropStatus' });

export const dropSchema = z
  .object({
    id: z.uuid(),
    speciesId: z.string(),
    activityId: z.uuid(),
    status: dropStatusSchema,
    /** Créature créée en gardant le drop. */
    creatureId: z.uuid().nullable(),
    /** Combat engagé contre cette créature, s'il y en a un. */
    battleId: z.uuid().nullable(),
    createdAt: z.iso.datetime(),
    resolvedAt: z.iso.datetime().nullable(),
  })
  .meta({ id: 'Drop' });

export const activityResultSchema = z
  .object({
    activity: activitySchema,
    gains: z.array(creatureGainSchema),
    /** Première rencontre de la sortie (`drops[0]`), gardée pour les anciennes versions. */
    drop: nullable(dropSchema),
    /** Toutes les rencontres de la sortie : une par tranche de 5 km, 3 au plus. */
    drops: z.array(dropSchema),
    /**
     * Bonus de repos : XP ajoutée aux gains (déjà incluse dans `gains`) pour les jours
     * sans sortie qui précèdent. `creditedXp` de la sortie reste la distance créditée.
     */
    restBonus: z.object({ days: z.number().int().min(0), xp: z.number().int().min(0) }),
    /** Essences gagnées, par type activé. */
    essences: essencesSchema,
    /** Foulées gagnées : 10 par km crédité. */
    foulees: z.number().int().min(0),
    /** Cellules capturées et sièges déclenchés (vide pour une sortie refusée). */
    territory: territoryOutcomeSchema,
  })
  .meta({ id: 'ActivityResult' });

export const activityIdParamsSchema = z.object({ activityId: z.uuid() });

export const listActivitiesQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(ACTIVITIES_PAGE_MAX).default(20),
  cursor: z.uuid().optional(),
});

export const activityListResponseSchema = z
  .object({ items: z.array(activitySchema), nextCursor: z.uuid().nullable() })
  .meta({ id: 'ActivityListResponse' });

export const dropIdParamsSchema = z.object({ dropId: z.uuid() });

/** Drops à traiter (à affronter ou capturés) : bornés en pratique par les sorties récentes. */
export const dropListResponseSchema = z
  .object({ items: z.array(dropSchema) })
  .meta({ id: 'DropListResponse' });

export const claimDropRequestSchema = z
  .object({ decision: z.enum(['team', 'reserve', 'release']) })
  .meta({ id: 'ClaimDropRequest' });

export const claimDropResponseSchema = z
  .object({ drop: dropSchema, creature: nullable(creatureSchema) })
  .meta({ id: 'ClaimDropResponse' });

export type ActivityKind = z.infer<typeof activityKindSchema>;
export type TrackPointDto = z.infer<typeof trackPointSchema>;
export type CreateActivityRequest = z.input<typeof createActivityRequestSchema>;
export type Activity = z.infer<typeof activitySchema>;
export type CreatureGainDto = z.infer<typeof creatureGainSchema>;
export type Drop = z.infer<typeof dropSchema>;
export type ActivityResult = z.infer<typeof activityResultSchema>;
export type ListActivitiesQuery = z.output<typeof listActivitiesQuerySchema>;
export type ActivityListResponse = z.infer<typeof activityListResponseSchema>;
export type DropListResponse = z.infer<typeof dropListResponseSchema>;
export type ClaimDropRequest = z.infer<typeof claimDropRequestSchema>;
export type ClaimDropResponse = z.infer<typeof claimDropResponseSchema>;
