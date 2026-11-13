import type { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import { errorResponses, json, sessionSecurity as security } from '../common/openapi.js';
import {
  activityIdParamsSchema,
  activityListResponseSchema,
  activityResultSchema,
  claimDropRequestSchema,
  claimDropResponseSchema,
  createActivityRequestSchema,
  dropIdParamsSchema,
  dropListResponseSchema,
  listActivitiesQuerySchema,
} from './schemas.js';

export function registerActivityPaths(registry: OpenAPIRegistry): void {
  registry.registerPath({
    method: 'post',
    path: '/api/v1/activities',
    operationId: 'createActivity',
    tags: ['activities'],
    summary: 'Envoyer une sortie enregistrée par le GPS de l’application',
    description:
      'Le serveur valide le tracé (vitesse, sauts GPS), calcule la distance, la météo, ' +
      'l’XP et les points d’entraînement, puis tire une éventuelle rencontre. ' +
      'Idempotent par `clientId` : renvoyer la même sortie redonne le même résultat. ' +
      'Starter non choisi → 409 `PLAYER_NOT_ONBOARDED`. Un tracé refusé est enregistré ' +
      'avec le statut `rejected` et ne rapporte rien.',
    security,
    request: { body: { content: json(createActivityRequestSchema) } },
    responses: {
      200: { description: 'Résultat de la sortie.', content: json(activityResultSchema) },
      ...errorResponses(400, 401, 409),
    },
  });

  registry.registerPath({
    method: 'get',
    path: '/api/v1/activities',
    operationId: 'listActivities',
    tags: ['activities'],
    summary: 'Mes sorties (de la plus récente à la plus ancienne)',
    security,
    request: { query: listActivitiesQuerySchema },
    responses: {
      200: { description: 'Une page de sorties.', content: json(activityListResponseSchema) },
      ...errorResponses(400, 401),
    },
  });

  registry.registerPath({
    method: 'get',
    path: '/api/v1/activities/{activityId}',
    operationId: 'getActivity',
    tags: ['activities'],
    summary: 'Résultat d’une sortie',
    description: 'La sortie d’un autre joueur répond 404 `ACTIVITY_NOT_FOUND`.',
    security,
    request: { params: activityIdParamsSchema },
    responses: {
      200: { description: 'Résultat de la sortie.', content: json(activityResultSchema) },
      ...errorResponses(400, 401, 404),
    },
  });

  registry.registerPath({
    method: 'get',
    path: '/api/v1/drops',
    operationId: 'listPendingDrops',
    tags: ['drops'],
    summary: 'Mes rencontres en attente de décision',
    security,
    responses: {
      200: { description: 'Drops en attente.', content: json(dropListResponseSchema) },
      ...errorResponses(401),
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/v1/drops/{dropId}/claim',
    operationId: 'claimDrop',
    tags: ['drops'],
    summary: 'Garder (équipe ou réserve) ou relâcher une créature rencontrée',
    description:
      'Déjà résolu → 409 `DROP_ALREADY_RESOLVED` ; équipe ou réserve pleine → 409 ' +
      '`CREATURE_TEAM_FULL` / `CREATURE_RESERVE_FULL`. Le drop d’un autre joueur répond 404 ' +
      '`DROP_NOT_FOUND`.',
    security,
    request: { params: dropIdParamsSchema, body: { content: json(claimDropRequestSchema) } },
    responses: {
      200: { description: 'Drop résolu.', content: json(claimDropResponseSchema) },
      ...errorResponses(400, 401, 404, 409),
    },
  });
}
