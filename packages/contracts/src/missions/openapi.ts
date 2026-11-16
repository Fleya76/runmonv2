import type { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import { errorResponses, json, sessionSecurity as security } from '../common/openapi.js';
import {
  claimMissionResponseSchema,
  missionListResponseSchema,
  missionParamsSchema,
  missionSchema,
  weeklyMissionsSchema,
  weeklySlotParamsSchema,
} from './schemas.js';

export function registerMissionPaths(registry: OpenAPIRegistry): void {
  registry.registerPath({
    method: 'get',
    path: '/api/v1/missions',
    operationId: 'listMissions',
    tags: ['missions'],
    summary: 'Mes missions du jour',
    description:
      'Trois missions par jour (UTC) : une de course, deux jouables partout. Les missions de ' +
      'la veille terminées et non réclamées restent listées un jour de plus.',
    security,
    responses: {
      200: { description: 'Missions.', content: json(missionListResponseSchema) },
      ...errorResponses(401, 409),
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/v1/missions/{day}/{slot}/claim',
    operationId: 'claimMission',
    tags: ['missions'],
    summary: 'Réclamer la récompense d’une mission terminée',
    description:
      'Mission inconnue ou trop ancienne → 404 `MISSION_NOT_FOUND` ; non terminée → 409 ' +
      '`MISSION_NOT_COMPLETED` ; déjà réclamée → 409 `MISSION_ALREADY_CLAIMED`.',
    security,
    request: { params: missionParamsSchema },
    responses: {
      200: { description: 'Récompense accordée.', content: json(claimMissionResponseSchema) },
      ...errorResponses(400, 401, 404, 409),
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/v1/missions/{day}/{slot}/reroll',
    operationId: 'rerollMission',
    tags: ['missions'],
    summary: 'Remplacer une mission du jour par une mission jouable partout',
    description:
      'Un remplacement par jour, sur une mission du jour non réclamée ; sinon 409 ' +
      '`MISSION_CANNOT_REROLL`.',
    security,
    request: { params: missionParamsSchema },
    responses: {
      200: { description: 'Mission de remplacement.', content: json(missionSchema) },
      ...errorResponses(400, 401, 404, 409),
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/v1/missions/weekly/{slot}/claim',
    operationId: 'claimWeeklyMission',
    tags: ['missions'],
    summary: 'Réclamer une mission de la semaine terminée',
    description:
      'Mission inconnue → 404 `MISSION_NOT_FOUND` ; non terminée → 409 `MISSION_NOT_COMPLETED` ; ' +
      'déjà réclamée → 409 `MISSION_ALREADY_CLAIMED`.',
    security,
    request: { params: weeklySlotParamsSchema },
    responses: {
      200: { description: 'Missions de la semaine.', content: json(weeklyMissionsSchema) },
      ...errorResponses(400, 401, 404, 409),
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/v1/missions/weekly/chest/claim',
    operationId: 'claimWeeklyChest',
    tags: ['missions'],
    summary: 'Ouvrir le coffre de la semaine',
    description:
      'À partir de 3 missions de la semaine terminées ; sinon 409 `MISSION_NOT_COMPLETED`. ' +
      'Déjà ouvert → 409 `MISSION_ALREADY_CLAIMED`.',
    security,
    responses: {
      200: { description: 'Missions de la semaine.', content: json(weeklyMissionsSchema) },
      ...errorResponses(401, 409),
    },
  });
}
