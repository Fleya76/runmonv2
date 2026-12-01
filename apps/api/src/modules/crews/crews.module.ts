import { Module } from '@nestjs/common';
import { ActivitiesModule } from '../activities/index.js';
import { CreaturesModule } from '../creatures/index.js';
import { EconomyModule } from '../economy/index.js';
import { NotificationsModule } from '../notifications/index.js';
import { CrewRaidWatcher } from './application/crew-raid-watcher.js';
import { CrewsService } from './application/crews.service.js';
import { CrewsRepository } from './infrastructure/crews.repository.js';
import { CrewHooks } from './presentation/crew-hooks.js';
import { CrewsController } from './presentation/crews.controller.js';

@Module({
  imports: [ActivitiesModule, CreaturesModule, EconomyModule, NotificationsModule],
  controllers: [CrewsController],
  providers: [CrewsService, CrewsRepository, CrewRaidWatcher, CrewHooks],
  // La carte lit les appartenances : pas de siège ni d'assaut entre alliés. Ligue et
  // carte signalent leurs victoires au boss d'équipe.
  exports: [CrewsRepository, CrewRaidWatcher],
})
export class CrewsModule {}
