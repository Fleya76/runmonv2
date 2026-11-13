import { Module } from '@nestjs/common';
import { ActivitiesModule } from '../activities/index.js';
import { CreaturesModule } from '../creatures/index.js';
import { BattlesService } from './application/battles.service.js';
import { BattlesRepository } from './infrastructure/battles.repository.js';
import { BattlesController } from './presentation/battles.controller.js';

@Module({
  imports: [ActivitiesModule, CreaturesModule],
  controllers: [BattlesController],
  providers: [BattlesService, BattlesRepository],
  exports: [BattlesService],
})
export class BattlesModule {}
