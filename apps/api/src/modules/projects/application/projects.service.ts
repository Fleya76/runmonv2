import { Injectable } from '@nestjs/common';
import {
  type CreateProjectRequest,
  type ListProjectsQuery,
  ProjectErrorCode,
  type UpdateProjectRequest,
} from '@runmon/contracts';
import { AppError } from '../../../common/errors/app-error.js';
import { decidePatch } from '../domain/project.js';
import {
  ProjectNameTakenError,
  type ProjectRecord,
  ProjectsRepository,
} from '../infrastructure/projects.repository.js';

const notFound = () => AppError.notFound(ProjectErrorCode.NotFound, 'Projet introuvable.');

/**
 * Cas d'usage des projets. Le propriétaire vient toujours de la session
 * vérifiée par le serveur, jamais de la requête.
 */
@Injectable()
export class ProjectsService {
  constructor(private readonly repository: ProjectsRepository) {}

  async list(
    ownerId: string,
    query: ListProjectsQuery,
  ): Promise<{ items: ProjectRecord[]; nextCursor: string | null }> {
    // Un élément de plus que demandé indique s'il existe une page suivante.
    const rows = await this.repository.listOwned(ownerId, { ...query, limit: query.limit + 1 });
    const items = rows.slice(0, query.limit);
    const hasMore = rows.length > query.limit;
    return { items, nextCursor: hasMore ? (items.at(-1)?.id ?? null) : null };
  }

  async get(ownerId: string, id: string): Promise<ProjectRecord> {
    const project = await this.repository.findOwned(ownerId, id);
    if (!project) throw notFound();
    return project;
  }

  async create(ownerId: string, input: CreateProjectRequest): Promise<ProjectRecord> {
    return this.withNameConflict(() => this.repository.create(ownerId, input));
  }

  async update(ownerId: string, id: string, patch: UpdateProjectRequest): Promise<ProjectRecord> {
    const current = await this.get(ownerId, id);
    const decision = decidePatch(current, patch);
    if (!decision.ok) {
      throw AppError.conflict(
        ProjectErrorCode.Archived,
        'Ce projet est archivé : désarchivez-le pour le modifier.',
      );
    }
    if (Object.keys(decision.changes).length === 0) return current;

    const updated = await this.withNameConflict(() =>
      this.repository.updateOwned(ownerId, id, decision.changes),
    );
    // Supprimé entre la lecture et l'écriture.
    if (!updated) throw notFound();
    return updated;
  }

  async delete(ownerId: string, id: string): Promise<void> {
    if (!(await this.repository.deleteOwned(ownerId, id))) throw notFound();
  }

  private async withNameConflict<T>(operation: () => Promise<T>): Promise<T> {
    try {
      return await operation();
    } catch (error) {
      if (error instanceof ProjectNameTakenError) {
        throw AppError.conflict(
          ProjectErrorCode.NameTaken,
          'Vous avez déjà un projet portant ce nom.',
        );
      }
      throw error;
    }
  }
}
