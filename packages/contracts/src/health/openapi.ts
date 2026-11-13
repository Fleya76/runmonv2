import type { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import { errorResponses, json } from '../common/openapi.js';
import { healthResponseSchema, readinessResponseSchema } from './schemas.js';

export function registerHealthPaths(registry: OpenAPIRegistry): void {
  registry.registerPath({
    method: 'get',
    path: '/api/v1/health',
    operationId: 'getHealth',
    tags: ['health'],
    summary: 'Vivacité du processus (ne dépend d’aucun service externe)',
    responses: {
      200: { description: 'Le processus répond.', content: json(healthResponseSchema) },
      ...errorResponses(),
    },
  });

  registry.registerPath({
    method: 'get',
    path: '/api/v1/health/ready',
    operationId: 'getReadiness',
    tags: ['health'],
    summary: 'Disponibilité : l’API et ses dépendances peuvent servir du trafic',
    responses: {
      200: { description: 'Prête.', content: json(readinessResponseSchema) },
      503: {
        description: 'Une dépendance est indisponible.',
        content: json(readinessResponseSchema),
      },
      ...errorResponses(),
    },
  });
}
