import type { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import { errorResponses, json, sessionSecurity as security } from '../common/openapi.js';
import {
  bestiaryResponseSchema,
  chooseStarterRequestSchema,
  creatureIdParamsSchema,
  creatureListResponseSchema,
  creatureSchema,
  evolveCreatureRequestSchema,
  listCreaturesQuerySchema,
  moveCreatureRequestSchema,
  playerSchema,
  speciesListResponseSchema,
  updateAnalyticsConsentRequestSchema,
} from './schemas.js';

const ownership =
  'Une créature appartenant à un autre joueur répond 404 `CREATURE_NOT_FOUND`, ' +
  'comme une créature inexistante.';

export function registerCreaturePaths(registry: OpenAPIRegistry): void {
  registry.registerPath({
    method: 'get',
    path: '/api/v1/species',
    operationId: 'listSpecies',
    tags: ['creatures'],
    summary: 'Catalogue des espèces (Bestiaire)',
    description:
      'Le catalogue vient des règles de jeu (`@runmon/game-core`) de la version courante.',
    security,
    responses: {
      200: { description: 'Toutes les espèces.', content: json(speciesListResponseSchema) },
      ...errorResponses(401),
    },
  });

  registry.registerPath({
    method: 'get',
    path: '/api/v1/bestiary',
    operationId: 'getBestiary',
    tags: ['creatures'],
    summary: 'Mon Bestiaire : espèces vues et capturées',
    description:
      'Calculé à partir des créatures possédées (et des formes précédentes des créatures ' +
      'évoluées) et de toutes les rencontres, quelle que soit leur issue.',
    security,
    responses: {
      200: { description: 'Le Bestiaire.', content: json(bestiaryResponseSchema) },
      ...errorResponses(401),
    },
  });

  registry.registerPath({
    method: 'get',
    path: '/api/v1/player',
    operationId: 'getPlayer',
    tags: ['player'],
    summary: 'Mon profil de joueur',
    security,
    responses: {
      200: { description: 'Le profil.', content: json(playerSchema) },
      ...errorResponses(401),
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/v1/player/starter',
    operationId: 'chooseStarter',
    tags: ['player'],
    summary: 'Choisir son starter (une seule fois)',
    description:
      'Crée la première créature, active dans l’équipe. Déjà fait → 409 `PLAYER_ALREADY_ONBOARDED`.',
    security,
    request: { body: { content: json(chooseStarterRequestSchema) } },
    responses: {
      201: { description: 'Starter créé.', content: json(creatureSchema) },
      ...errorResponses(400, 401, 409),
    },
  });

  registry.registerPath({
    method: 'put',
    path: '/api/v1/player/analytics',
    operationId: 'updateAnalyticsConsent',
    tags: ['player'],
    summary: 'Accepter ou refuser la mesure de rétention',
    description:
      'Accepté : chaque jour d’ouverture de l’app est noté (jour UTC, rien d’autre). Refusé : ' +
      'les jours déjà notés sont supprimés. Idempotent. Joueur sans starter → 409.',
    security,
    request: { body: { content: json(updateAnalyticsConsentRequestSchema) } },
    responses: {
      200: { description: 'Le profil à jour.', content: json(playerSchema) },
      ...errorResponses(400, 401, 409),
    },
  });

  registry.registerPath({
    method: 'get',
    path: '/api/v1/creatures',
    operationId: 'listCreatures',
    tags: ['creatures'],
    summary: 'Mes créatures (équipe puis réserve)',
    security,
    request: { query: listCreaturesQuerySchema },
    responses: {
      200: { description: 'Les créatures.', content: json(creatureListResponseSchema) },
      ...errorResponses(400, 401),
    },
  });

  registry.registerPath({
    method: 'get',
    path: '/api/v1/creatures/{creatureId}',
    operationId: 'getCreature',
    tags: ['creatures'],
    summary: 'Consulter une créature',
    description: ownership,
    security,
    request: { params: creatureIdParamsSchema },
    responses: {
      200: { description: 'La créature.', content: json(creatureSchema) },
      ...errorResponses(400, 401, 404),
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/v1/creatures/{creatureId}/activate',
    operationId: 'activateCreature',
    tags: ['creatures'],
    summary: 'Rendre une créature active (elle reçoit l’XP des sorties)',
    description: `${ownership} Hors de l’équipe → 409 \`CREATURE_NOT_IN_TEAM\`.`,
    security,
    request: { params: creatureIdParamsSchema },
    responses: {
      200: { description: 'Créature active.', content: json(creatureSchema) },
      ...errorResponses(400, 401, 404, 409),
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/v1/creatures/{creatureId}/move',
    operationId: 'moveCreature',
    tags: ['creatures'],
    summary: 'Déplacer une créature entre l’équipe et la réserve',
    description:
      `${ownership} Équipe ou réserve pleine → 409 \`CREATURE_TEAM_FULL\` / ` +
      '`CREATURE_RESERVE_FULL` ; la créature active reste dans l’équipe ' +
      '(409 `CREATURE_ACTIVE_IN_RESERVE`).',
    security,
    request: {
      params: creatureIdParamsSchema,
      body: { content: json(moveCreatureRequestSchema) },
    },
    responses: {
      200: { description: 'Créature déplacée.', content: json(creatureSchema) },
      ...errorResponses(400, 401, 404, 409),
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/v1/creatures/{creatureId}/evolve',
    operationId: 'evolveCreature',
    tags: ['creatures'],
    summary: 'Faire évoluer une créature',
    description:
      `${ownership} Niveau ou condition de course non atteints, ou stade final → ` +
      '409 `CREATURE_CANNOT_EVOLVE`. Avec `useEssences`, la condition de course peut être ' +
      'payée en Essences du type (le niveau reste exigé) ; solde insuffisant → ' +
      '409 `CREATURE_NOT_ENOUGH_ESSENCES`. Sans corps : condition de course seule.',
    security,
    request: {
      params: creatureIdParamsSchema,
      body: { content: json(evolveCreatureRequestSchema), required: false },
    },
    responses: {
      200: { description: 'Créature évoluée.', content: json(creatureSchema) },
      ...errorResponses(400, 401, 404, 409),
    },
  });
}
