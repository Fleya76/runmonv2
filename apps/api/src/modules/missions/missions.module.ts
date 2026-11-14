import { Module } from '@nestjs/common';
import { CreaturesModule } from '../creatures/index.js';
import { EconomyModule } from '../economy/index.js';
import { MissionsService } from './application/missions.service.js';
import { MissionsRepository } from './infrastructure/missions.repository.js';
import { MissionsController } from './presentation/missions.controller.js';

@Module({
  imports: [CreaturesModule, EconomyModule],
  controllers: [MissionsController],
  providers: [MissionsService, MissionsRepository],
})
export class MissionsModule {}
