import type { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import { z } from 'zod';
import { errorResponses, json, sessionSecurity as security } from '../common/openapi.js';
import {
  startStravaAuthRequestSchema,
  startStravaAuthResponseSchema,
  stravaCallbackQuerySchema,
  stravaStatusSchema,
  stravaSyncResponseSchema,
  stravaWebhookChallengeQuerySchema,
  stravaWebhookEventSchema,
} from './schemas.js';

export function registerStravaPaths(registry: OpenAPIRegistry): void {
  registry.registerPath({
    method: 'get',
    path: '/api/v1/strava',
    operationId: 'getStravaStatus',
    tags: ['strava'],
    summary: 'Mon compte Strava relié',
    security,
    responses: {
      200: { description: 'État de la liaison.', content: json(stravaStatusSchema) },
      ...errorResponses(401),
    },
  });

  registry.registerPath({
    method: 'delete',
    path: '/api/v1/strava',
    operationId: 'disconnectStrava',
    tags: ['strava'],
    summary: 'Délier mon compte Strava',
    description:
      'Révoque l’accès auprès de Strava et efface les jetons. Les sorties déjà importées ' +
      'restent. Idempotent.',
    security,
    responses: {
      204: { description: 'Compte délié.' },
      ...errorResponses(401),
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/v1/strava/authorize',
    operationId: 'startStravaAuth',
    tags: ['strava'],
    summary: 'Commencer la liaison d’un compte Strava',
    description:
      'Renvoie l’adresse de la page d’autorisation de Strava, à ouvrir dans le navigateur. ' +
      'Après la réponse du joueur, le serveur renvoie vers `returnUrl` avec `?status=…` ' +
      '(`StravaAuthOutcome`). Strava non configuré → 503 `STRAVA_UNAVAILABLE` ; adresse de ' +
      'retour refusée → 400 `STRAVA_INVALID_RETURN_URL`.',
    security,
    request: { body: { content: json(startStravaAuthRequestSchema) } },
    responses: {
      200: { description: 'Page d’autorisation.', content: json(startStravaAuthResponseSchema) },
      ...errorResponses(400, 401),
      503: { description: 'Strava n’est pas configuré sur ce serveur.' },
    },
  });

  registry.registerPath({
    method: 'get',
    path: '/api/v1/strava/callback',
    operationId: 'stravaCallback',
    tags: ['strava'],
    summary: 'Retour de l’autorisation Strava (navigateur)',
    description:
      'Appelée par le navigateur au retour de Strava, sans session : le paramètre `state` ' +
      'identifie la demande. Redirige toujours vers l’adresse de retour de l’app.',
    request: { query: stravaCallbackQuerySchema },
    responses: {
      302: { description: 'Redirection vers l’app, avec `?status=…`.' },
      400: { description: 'Demande inconnue ou expirée, sans adresse de retour connue.' },
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/v1/strava/sync',
    operationId: 'syncStrava',
    tags: ['strava'],
    summary: 'Importer mes dernières sorties Strava',
    description:
      'Met en file les activités Strava des 30 derniers jours pas encore importées ; elles ' +
      'arrivent dans les sorties quelques secondes plus tard. Pas de compte relié → 409 ' +
      '`STRAVA_NOT_CONNECTED`.',
    security,
    responses: {
      200: { description: 'Activités mises en file.', content: json(stravaSyncResponseSchema) },
      ...errorResponses(401, 409),
      503: { description: 'Strava n’est pas configuré sur ce serveur.' },
    },
  });

  registry.registerPath({
    method: 'get',
    path: '/api/v1/strava/webhook',
    operationId: 'stravaWebhookChallenge',
    tags: ['strava'],
    summary: 'Validation de l’abonnement aux webhooks (Strava)',
    request: { query: stravaWebhookChallengeQuerySchema },
    responses: {
      200: {
        description: 'Défi renvoyé.',
        content: json(z.object({ 'hub.challenge': z.string() })),
      },
      403: { description: 'Jeton de vérification incorrect.' },
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/v1/strava/webhook',
    operationId: 'stravaWebhookEvent',
    tags: ['strava'],
    summary: 'Évènement Strava (nouvelle activité, révocation)',
    description: 'Répond aussitôt ; l’import se fait ensuite, par la file d’import.',
    request: { body: { content: json(stravaWebhookEventSchema) } },
    responses: { 200: { description: 'Reçu.' }, ...errorResponses(400) },
  });
}
