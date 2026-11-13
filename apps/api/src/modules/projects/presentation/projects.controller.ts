import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import {
  type CreateProjectRequest,
  createProjectRequestSchema,
  type ListProjectsQuery,
  listProjectsQuerySchema,
  type Project,
  projectIdParamsSchema,
  type ProjectListResponse,
  type UpdateProjectRequest,
  updateProjectRequestSchema,
} from '@runmon/contracts';
import { ZodValidationPipe } from '../../../common/validation/zod-validation.pipe.js';
import { type AuthenticatedUser, CurrentUser } from '../../auth/index.js';
import { ProjectsService } from '../application/projects.service.js';
import { toProjectDto } from './project.mapper.js';

const projectId = new ZodValidationPipe(projectIdParamsSchema);

@Controller({ path: 'projects', version: '1' })
export class ProjectsController {
  constructor(private readonly projects: ProjectsService) {}

  @Get()
  async list(
    @CurrentUser() user: AuthenticatedUser,
    @Query(new ZodValidationPipe(listProjectsQuerySchema)) query: ListProjectsQuery,
  ): Promise<ProjectListResponse> {
    const page = await this.projects.list(user.id, query);
    return { items: page.items.map(toProjectDto), nextCursor: page.nextCursor };
  }

  @Post()
  async create(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(createProjectRequestSchema)) body: CreateProjectRequest,
  ): Promise<Project> {
    return toProjectDto(await this.projects.create(user.id, body));
  }

  @Get(':projectId')
  async get(
    @CurrentUser() user: AuthenticatedUser,
    @Param(projectId) params: { projectId: string },
  ): Promise<Project> {
    return toProjectDto(await this.projects.get(user.id, params.projectId));
  }

  @Patch(':projectId')
  async update(
    @CurrentUser() user: AuthenticatedUser,
    @Param(projectId) params: { projectId: string },
    @Body(new ZodValidationPipe(updateProjectRequestSchema)) body: UpdateProjectRequest,
  ): Promise<Project> {
    return toProjectDto(await this.projects.update(user.id, params.projectId, body));
  }

  @Delete(':projectId')
  @HttpCode(204)
  async delete(
    @CurrentUser() user: AuthenticatedUser,
    @Param(projectId) params: { projectId: string },
  ): Promise<void> {
    await this.projects.delete(user.id, params.projectId);
  }
}
