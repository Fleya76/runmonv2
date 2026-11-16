import { Module } from '@nestjs/common';
import { CreaturesModule } from '../creatures/index.js';
import { EconomyModule } from '../economy/index.js';
import { NotificationsModule } from '../notifications/index.js';
import { CrewsService } from './application/crews.service.js';
import { CrewsRepository } from './infrastructure/crews.repository.js';
import { CrewsController } from './presentation/crews.controller.js';

@Module({
  imports: [CreaturesModule, EconomyModule, NotificationsModule],
  controllers: [CrewsController],
  providers: [CrewsService, CrewsRepository],
  // La carte lit les appartenances : pas de siège ni d'assaut entre alliés.
  exports: [CrewsRepository],
})
export class CrewsModule {}
