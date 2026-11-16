import { Module } from '@nestjs/common';
import { ActivitiesModule } from '../activities/index.js';
import { BattlesModule } from '../battles/index.js';
import { CreaturesModule } from '../creatures/index.js';
import { CrewsModule } from '../crews/index.js';
import { EconomyModule } from '../economy/index.js';
import { NotificationsModule } from '../notifications/index.js';
import { TerritoriesService } from './application/territories.service.js';
import { TerritoriesRepository } from './infrastructure/territories.repository.js';
import { TerritoriesController } from './presentation/territories.controller.js';
import { TerritoryHooks } from './presentation/territory-hooks.js';

@Module({
  imports: [
    ActivitiesModule,
    BattlesModule,
    CreaturesModule,
    CrewsModule,
    EconomyModule,
    NotificationsModule,
  ],
  controllers: [TerritoriesController],
  providers: [TerritoriesService, TerritoriesRepository, TerritoryHooks],
})
export class TerritoriesModule {}
