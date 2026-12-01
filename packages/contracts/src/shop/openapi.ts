import type { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import { errorResponses, json, sessionSecurity as security } from '../common/openapi.js';
import { buyEssencesRequestSchema, buyEssencesResponseSchema, shopSchema } from './schemas.js';

export function registerShopPaths(registry: OpenAPIRegistry): void {
  registry.registerPath({
    method: 'get',
    path: '/api/v1/shop',
    operationId: 'getShop',
    tags: ['shop'],
    summary: 'Boutique de Foulées',
    description: 'Prix des Essences et solde de Foulées.',
    security,
    responses: {
      200: { description: 'Prix et solde.', content: json(shopSchema) },
      ...errorResponses(401),
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/v1/shop/essences',
    operationId: 'buyEssences',
    tags: ['shop'],
    summary: 'Acheter des Essences avec des Foulées',
    description:
      'Les Foulées se gagnent en jouant, jamais avec de l’argent. Rejouable avec le même ' +
      '`clientId` sans double débit. Solde insuffisant → 409 `SHOP_NOT_ENOUGH_FOULEES` ; ' +
      'joueur sans starter → 409.',
    security,
    request: { body: { content: json(buyEssencesRequestSchema) } },
    responses: {
      200: { description: 'Nouveaux soldes.', content: json(buyEssencesResponseSchema) },
      ...errorResponses(400, 401, 409),
    },
  });
}
