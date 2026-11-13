import type { Project } from '@runmon/contracts';
import type { ProjectRecord } from '../infrastructure/projects.repository.js';

/** Contrat public : le propriétaire n'est pas exposé (c'est toujours l'appelant). */
export function toProjectDto(project: ProjectRecord): Project {
  return {
    id: project.id,
    name: project.name,
    description: project.description,
    status: project.status,
    createdAt: project.createdAt.toISOString(),
    updatedAt: project.updatedAt.toISOString(),
  };
}
