import { z } from 'zod';

export const StravaErrorCode = {
  /** Strava n'est pas configuré sur ce serveur, ou ne répond pas (503). */
  Unavailable: 'STRAVA_UNAVAILABLE',
  /** Adresse de retour vers l'app refusée (400). */
  InvalidReturnUrl: 'STRAVA_INVALID_RETURN_URL',
  /** Aucun compte Strava relié (409). */
  NotConnected: 'STRAVA_NOT_CONNECTED',
} as const;

/**
 * Issue de l'autorisation, ajoutée à l'adresse de retour (`?status=…`) :
 * `connected`, `denied` (refus sur Strava), `already-linked` (ce compte Strava est
 * relié à un autre joueur), `missing-scope` (lecture des activités non accordée),
 * `expired` (demande trop ancienne), `error`.
 */
export const stravaAuthOutcomeSchema = z
  .enum(['connected', 'denied', 'already-linked', 'missing-scope', 'expired', 'error'])
  .meta({ id: 'StravaAuthOutcome' });

export const stravaStatusSchema = z
  .object({
    /** Strava est configuré sur ce serveur. */
    available: z.boolean(),
    connected: z.boolean(),
    athleteName: z.string().nullable(),
    connectedAt: z.iso.datetime().nullable(),
    lastSyncAt: z.iso.datetime().nullable(),
    /** Activités Strava en attente d'import. */
    pendingImports: z.number().int().min(0),
  })
  .meta({ id: 'StravaStatus' });

export const startStravaAuthRequestSchema = z
  .object({
    /**
     * Où renvoyer le navigateur une fois l'autorisation donnée (lien profond de l'app).
     * Doit commencer par un préfixe autorisé par le serveur.
     */
    returnUrl: z.string().min(1).max(500),
  })
  .meta({ id: 'StartStravaAuthRequest' });

export const startStravaAuthResponseSchema = z
  .object({ authorizeUrl: z.url() })
  .meta({ id: 'StartStravaAuthResponse' });

export const stravaSyncResponseSchema = z
  .object({
    /** Activités ajoutées à la file d'import (les plus récentes, 30 jours au plus). */
    queued: z.number().int().min(0),
  })
  .meta({ id: 'StravaSyncResponse' });

export const stravaCallbackQuerySchema = z.object({
  state: z.string().max(200).optional(),
  code: z.string().max(200).optional(),
  scope: z.string().max(200).optional(),
  error: z.string().max(200).optional(),
});

/** Validation de l'abonnement aux webhooks (`GET`), envoyée par Strava. */
export const stravaWebhookChallengeQuerySchema = z.object({
  'hub.mode': z.literal('subscribe'),
  'hub.challenge': z.string().min(1).max(200),
  'hub.verify_token': z.string().max(200),
});

/** Évènement de webhook Strava (`POST`). */
export const stravaWebhookEventSchema = z
  .object({
    object_type: z.enum(['activity', 'athlete']),
    object_id: z.number().int(),
    aspect_type: z.enum(['create', 'update', 'delete']),
    owner_id: z.number().int(),
    subscription_id: z.number().int(),
    event_time: z.number().int(),
    updates: z.record(z.string(), z.unknown()).optional(),
  })
  .meta({ id: 'StravaWebhookEvent' });

export type StravaStatus = z.infer<typeof stravaStatusSchema>;
export type StravaAuthOutcome = z.infer<typeof stravaAuthOutcomeSchema>;
export type StartStravaAuthRequest = z.infer<typeof startStravaAuthRequestSchema>;
export type StartStravaAuthResponse = z.infer<typeof startStravaAuthResponseSchema>;
export type StravaSyncResponse = z.infer<typeof stravaSyncResponseSchema>;
export type StravaCallbackQuery = z.infer<typeof stravaCallbackQuerySchema>;
export type StravaWebhookChallengeQuery = z.infer<typeof stravaWebhookChallengeQuerySchema>;
export type StravaWebhookEvent = z.infer<typeof stravaWebhookEventSchema>;
