import type { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import { dropIdParamsSchema } from '../activities/schemas.js';
import { errorResponses, json, sessionSecurity as security } from '../common/openapi.js';
import { battleIdParamsSchema, battleSchema, battleTurnRequestSchema } from './schemas.js';

export function registerBattlePaths(registry: OpenAPIRegistry): void {
  registry.registerPath({
    method: 'post',
    path: '/api/v1/drops/{dropId}/battle',
    operationId: 'startDropBattle',
    tags: ['battles'],
    summary: 'Affronter une créature rencontrée (rencontre sauvage)',
    description:
      'Combat 1 contre 1 entre la créature active du joueur et la créature rencontrée, au même ' +
      'niveau. Idempotent : renvoie le combat déjà engagé pour ce drop. Drop déjà résolu → 409 ' +
      '`DROP_ALREADY_RESOLVED` ; aucune créature active → 409 `BATTLE_NO_ACTIVE_CREATURE`. ' +
      'Le drop d’un autre joueur répond 404 `DROP_NOT_FOUND`.',
    security,
    request: { params: dropIdParamsSchema },
    responses: {
      200: { description: 'Le combat.', content: json(battleSchema) },
      ...errorResponses(401, 404, 409),
    },
  });

  registry.registerPath({
    method: 'get',
    path: '/api/v1/battles/{battleId}',
    operationId: 'getBattle',
    tags: ['battles'],
    summary: 'Un combat et son journal',
    description:
      'Un combat resté sans action au-delà de `expiresAt` est terminé en combat rapide. ' +
      'Le défenseur d’un siège peut revoir le combat une fois terminé (`perspective: defender`, ' +
      'camps et issue inversés). Tout autre combat d’un autre joueur répond 404 ' +
      '`BATTLE_NOT_FOUND`.',
    security,
    request: { params: battleIdParamsSchema },
    responses: {
      200: { description: 'Le combat.', content: json(battleSchema) },
      ...errorResponses(401, 404),
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/v1/battles/{battleId}/turns',
    operationId: 'playBattleTurn',
    tags: ['battles'],
    summary: 'Jouer une action ; l’IA adverse joue le même tour',
    description:
      'Le serveur arbitre : il valide l’action, fait choisir l’IA adverse et résout le tour. ' +
      '`step` différent de celui du combat → 409 `BATTLE_STEP_MISMATCH`, sauf pour une action ' +
      'déjà jouée, ignorée ; combat terminé → 409 `BATTLE_ENDED` ; action refusée par les ' +
      'règles → 409 (`BATTLE_NOT_ENOUGH_BREATH`, `BATTLE_UNKNOWN_MOVE`, ' +
      '`BATTLE_INVALID_SWITCH`…).',
    security,
    request: {
      params: battleIdParamsSchema,
      body: { content: json(battleTurnRequestSchema) },
    },
    responses: {
      200: { description: 'Le combat après ce tour.', content: json(battleSchema) },
      ...errorResponses(400, 401, 404, 409),
    },
  });
}
