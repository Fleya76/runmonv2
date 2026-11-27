import type { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import { errorResponses, json, sessionSecurity as security } from '../common/openapi.js';
import {
  stepsStatusSchema,
  stepsSyncRequestSchema,
  stepsSyncResponseSchema,
  updateStepsSettingsRequestSchema,
} from './schemas.js';

export function registerStepsPaths(registry: OpenAPIRegistry): void {
  registry.registerPath({
    method: 'get',
    path: '/api/v1/steps',
    operationId: 'getStepsStatus',
    tags: ['steps'],
    summary: 'Mes pas du jour',
    description: 'Activation, pas éligibles et XP accordée aujourd’hui (jour UTC).',
    security,
    responses: {
      200: { description: 'État des pas.', content: json(stepsStatusSchema) },
      ...errorResponses(401),
    },
  });

  registry.registerPath({
    method: 'put',
    path: '/api/v1/steps/settings',
    operationId: 'updateStepsSettings',
    tags: ['steps'],
    summary: 'Activer ou désactiver les pas',
    description:
      'Désactiver supprime les pas reçus ; l’XP déjà accordée reste acquise. Idempotent. ' +
      'Joueur sans starter → 409.',
    security,
    request: { body: { content: json(updateStepsSettingsRequestSchema) } },
    responses: {
      200: { description: 'Nouvel état.', content: json(stepsStatusSchema) },
      ...errorResponses(400, 401, 409),
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/v1/steps/sync',
    operationId: 'syncSteps',
    tags: ['steps'],
    summary: 'Envoyer les pas comptés par le téléphone',
    description:
      'Pas par heure, hors saisies manuelles. Les heures qui chevauchent une sortie ne ' +
      'comptent pas. L’XP va à la créature active, dans la limite du sous-plafond des pas et ' +
      'du plafond « Partout » du jour. Rejouable sans double crédit. Pas désactivés → 409 ' +
      '`STEPS_DISABLED` ; joueur sans starter → 409.',
    security,
    request: { body: { content: json(stepsSyncRequestSchema) } },
    responses: {
      200: { description: 'XP accordée et nouvel état.', content: json(stepsSyncResponseSchema) },
      ...errorResponses(400, 401, 409),
    },
  });
}
