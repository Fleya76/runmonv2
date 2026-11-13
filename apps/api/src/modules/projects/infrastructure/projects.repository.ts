import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../common/database/prisma.service.js';
import { Prisma, type Project, type ProjectStatus } from '../../../generated/prisma/client.js';
import type { ProjectState } from '../domain/project.js';

export type ProjectRecord = Project;

export class ProjectNameTakenError extends Error {}

/**
 * Accès aux projets. Chaque méthode exige le propriétaire : il est impossible
 * de lire ou modifier un projet sans filtrer par compte, donc d'oublier le
 * contrôle d'accès.
 */
@Injectable()
export class ProjectsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Page triée du plus récent au plus ancien (UUID v7 ordonnés dans le temps). */
  listOwned(
    ownerId: string,
    options: { status?: ProjectStatus | undefined; limit: number; cursor?: string | undefined },
  ): Promise<ProjectRecord[]> {
    return this.prisma.project.findMany({
      where: {
        ownerId,
        ...(options.status ? { status: options.status } : {}),
        ...(options.cursor ? { id: { lt: options.cursor } } : {}),
      },
      orderBy: { id: 'desc' },
      take: options.limit,
    });
  }

  findOwned(ownerId: string, id: string): Promise<ProjectRecord | null> {
    return this.prisma.project.findFirst({ where: { id, ownerId } });
  }

  async create(
    ownerId: string,
    data: { name: string; description: string },
  ): Promise<ProjectRecord> {
    return this.translateErrors(() => this.prisma.project.create({ data: { ...data, ownerId } }));
  }

  /** `null` si le projet n'existe pas ou n'appartient pas à ce compte. */
  async updateOwned(
    ownerId: string,
    id: string,
    changes: Partial<ProjectState>,
  ): Promise<ProjectRecord | null> {
    return this.translateErrors(async () => {
      const { count } = await this.prisma.project.updateMany({
        where: { id, ownerId },
        data: changes,
      });
      return count === 1 ? this.findOwned(ownerId, id) : null;
    });
  }

  async deleteOwned(ownerId: string, id: string): Promise<boolean> {
    const { count } = await this.prisma.project.deleteMany({ where: { id, ownerId } });
    return count === 1;
  }

  private async translateErrors<T>(operation: () => Promise<T>): Promise<T> {
    try {
      return await operation();
    } catch (error) {
      // Violation de l'index unique (propriétaire, nom insensible à la casse).
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ProjectNameTakenError();
      }
      throw error;
    }
  }
}
