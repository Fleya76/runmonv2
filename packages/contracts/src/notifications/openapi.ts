import type { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import { errorResponses, json, sessionSecurity as security } from '../common/openapi.js';
import {
  notificationSettingsSchema,
  pushDeviceParamsSchema,
  registerPushDeviceRequestSchema,
} from './schemas.js';

export function registerNotificationPaths(registry: OpenAPIRegistry): void {
  registry.registerPath({
    method: 'get',
    path: '/api/v1/notifications/settings',
    operationId: 'getNotificationSettings',
    tags: ['notifications'],
    summary: 'Catégories de notifications reçues',
    security,
    responses: {
      200: { description: 'Réglages.', content: json(notificationSettingsSchema) },
      ...errorResponses(401),
    },
  });

  registry.registerPath({
    method: 'put',
    path: '/api/v1/notifications/settings',
    operationId: 'updateNotificationSettings',
    tags: ['notifications'],
    summary: 'Choisir les catégories de notifications reçues',
    description:
      'Une catégorie coupée n’est plus mise en file (rien n’est envoyé plus tard). Idempotent. ' +
      'Joueur sans starter → 409.',
    security,
    request: { body: { content: json(notificationSettingsSchema) } },
    responses: {
      200: { description: 'Nouveaux réglages.', content: json(notificationSettingsSchema) },
      ...errorResponses(400, 401, 409),
    },
  });

  registry.registerPath({
    method: 'put',
    path: '/api/v1/notifications/devices',
    operationId: 'registerPushDevice',
    tags: ['notifications'],
    summary: 'Recevoir les notifications push sur cet appareil',
    description:
      'Idempotent. Un jeton déjà enregistré par un autre compte passe au compte connecté : ' +
      'un appareil ne notifie que son dernier utilisateur.',
    security,
    request: { body: { content: json(registerPushDeviceRequestSchema) } },
    responses: {
      204: { description: 'Appareil enregistré.' },
      ...errorResponses(400, 401),
    },
  });

  registry.registerPath({
    method: 'delete',
    path: '/api/v1/notifications/devices/{token}',
    operationId: 'unregisterPushDevice',
    tags: ['notifications'],
    summary: 'Ne plus recevoir de notifications sur cet appareil',
    description:
      'À appeler avant la déconnexion. Idempotent : un jeton inconnu, ou à un autre compte, ' +
      'ne change rien.',
    security,
    request: { params: pushDeviceParamsSchema },
    responses: {
      204: { description: 'Appareil retiré.' },
      ...errorResponses(400, 401),
    },
  });
}
