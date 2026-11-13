import type { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import { errorResponses, json, sessionSecurity as security } from '../common/openapi.js';
import {
  createProjectRequestSchema,
  listProjectsQuerySchema,
  projectIdParamsSchema,
  projectListResponseSchema,
  projectSchema,
  updateProjectRequestSchema,
} from './schemas.js';

const ownership =
  'Un projet appartenant à un autre compte répond 404 `PROJECT_NOT_FOUND`, ' +
  'comme un projet inexistant : son existence n’est pas révélée.';

export function registerProjectPaths(registry: OpenAPIRegistry): void {
  registry.registerPath({
    method: 'get',
    path: '/api/v1/projects',
    operationId: 'listProjects',
    tags: ['projects'],
    summary: 'Lister mes projets (du plus récent au plus ancien)',
    description:
      'Pagination par curseur : repasser `nextCursor` en `cursor` pour la page suivante.',
    security,
    request: { query: listProjectsQuerySchema },
    responses: {
      200: { description: 'Une page de projets.', content: json(projectListResponseSchema) },
      ...errorResponses(400, 401),
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/v1/projects',
    operationId: 'createProject',
    tags: ['projects'],
    summary: 'Créer un projet',
    description: 'Nom déjà utilisé par un autre de mes projets → 409 `PROJECT_NAME_TAKEN`.',
    security,
    request: { body: { content: json(createProjectRequestSchema) } },
    responses: {
      201: { description: 'Projet créé.', content: json(projectSchema) },
      ...errorResponses(400, 401, 409),
    },
  });

  registry.registerPath({
    method: 'get',
    path: '/api/v1/projects/{projectId}',
    operationId: 'getProject',
    tags: ['projects'],
    summary: 'Consulter un projet',
    description: ownership,
    security,
    request: { params: projectIdParamsSchema },
    responses: {
      200: { description: 'Le projet.', content: json(projectSchema) },
      ...errorResponses(400, 401, 404),
    },
  });

  registry.registerPath({
    method: 'patch',
    path: '/api/v1/projects/{projectId}',
    operationId: 'updateProject',
    tags: ['projects'],
    summary: 'Modifier un projet',
    description:
      `${ownership} Un projet archivé ne peut qu’être désarchivé ` +
      '(409 `PROJECT_ARCHIVED` sinon).',
    security,
    request: {
      params: projectIdParamsSchema,
      body: { content: json(updateProjectRequestSchema) },
    },
    responses: {
      200: { description: 'Projet modifié.', content: json(projectSchema) },
      ...errorResponses(400, 401, 404, 409),
    },
  });

  registry.registerPath({
    method: 'delete',
    path: '/api/v1/projects/{projectId}',
    operationId: 'deleteProject',
    tags: ['projects'],
    summary: 'Supprimer définitivement un projet',
    description: `${ownership} Pour le conserver sans l’afficher, préférer l’archivage.`,
    security,
    request: { params: projectIdParamsSchema },
    responses: {
      204: { description: 'Projet supprimé.' },
      ...errorResponses(400, 401, 404),
    },
  });
}
