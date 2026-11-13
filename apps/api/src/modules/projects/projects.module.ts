import { Module } from '@nestjs/common';
import { ProjectsService } from './application/projects.service.js';
import { ProjectsRepository } from './infrastructure/projects.repository.js';
import { ProjectsController } from './presentation/projects.controller.js';

@Module({
  controllers: [ProjectsController],
  providers: [ProjectsService, ProjectsRepository],
})
export class ProjectsModule {}
