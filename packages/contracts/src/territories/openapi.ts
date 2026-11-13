import type { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import { errorResponses, json, sessionSecurity as security } from '../common/openapi.js';
import {
  siegeIdParamsSchema,
  siegeListResponseSchema,
  siegeSchema,
  territoryCellsQuerySchema,
  territoryCellsResponseSchema,
  updateZoneDefenseRequestSchema,
  zoneIdParamsSchema,
  zoneListResponseSchema,
  zoneSchema,
} from './schemas.js';

export function registerTerritoryPaths(registry: OpenAPIRegistry): void {
  registry.registerPath({
    method: 'get',
    path: '/api/v1/territory/cells',
    operationId: 'listTerritoryCells',
    tags: ['territory'],
    summary: 'Cellules détenues dans une zone de carte',
    description:
      'Côté de la zone limité à 0,2° → 400 `TERRITORY_AREA_TOO_LARGE` au-delà. Les cellules ' +
      'neutres ne sont pas listées ; une cellule non recourue depuis 30 jours est neutre. ' +
      'Le propriétaire d’une cellule adverse n’est pas révélé.',
    security,
    request: { query: territoryCellsQuerySchema },
    responses: {
      200: { description: 'Cellules.', content: json(territoryCellsResponseSchema) },
      ...errorResponses(400, 401),
    },
  });

  registry.registerPath({
    method: 'get',
    path: '/api/v1/zones',
    operationId: 'listZones',
    tags: ['territory'],
    summary: 'Mes zones et leurs défenseurs',
    security,
    responses: {
      200: { description: 'Zones.', content: json(zoneListResponseSchema) },
      ...errorResponses(401),
    },
  });

  registry.registerPath({
    method: 'put',
    path: '/api/v1/zones/{zoneId}/defense',
    operationId: 'updateZoneDefense',
    tags: ['territory'],
    summary: 'Choisir le défenseur d’une zone et son profil d’IA',
    description:
      'Créature d’un autre joueur → 404 `CREATURE_NOT_FOUND` ; zone d’un autre joueur → 404 ' +
      '`ZONE_NOT_FOUND`.',
    security,
    request: {
      params: zoneIdParamsSchema,
      body: { content: json(updateZoneDefenseRequestSchema) },
    },
    responses: {
      200: { description: 'La zone.', content: json(zoneSchema) },
      ...errorResponses(400, 401, 404),
    },
  });

  registry.registerPath({
    method: 'get',
    path: '/api/v1/sieges',
    operationId: 'listSieges',
    tags: ['territory'],
    summary: 'Mes sièges : à jouer, et récents (en attaque comme en défense)',
    description: 'Un siège non joué sous 24 h est d’abord réglé en combat rapide.',
    security,
    responses: {
      200: { description: 'Sièges.', content: json(siegeListResponseSchema) },
      ...errorResponses(401),
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/v1/sieges/{siegeId}/battle',
    operationId: 'startSiegeBattle',
    tags: ['territory'],
    summary: 'Jouer un siège : combat contre le défenseur de la zone',
    description:
      'Engage (ou reprend) le combat 1 contre 1 entre la créature active et le défenseur, ' +
      'joué par son IA. Zone sans défenseur : les cellules sont prises sans combat et le siège ' +
      'revient réglé, sans `battleId`. Idempotent : un siège engagé ou réglé est renvoyé tel ' +
      'quel. Aucune créature active → 409 `BATTLE_NO_ACTIVE_CREATURE` ; siège d’un autre ' +
      'joueur → 404 `SIEGE_NOT_FOUND`.',
    security,
    request: { params: siegeIdParamsSchema },
    responses: {
      200: { description: 'Le siège.', content: json(siegeSchema) },
      ...errorResponses(401, 404, 409),
    },
  });
}
