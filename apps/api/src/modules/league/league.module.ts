import { Module } from '@nestjs/common';
import { BattlesModule } from '../battles/index.js';
import { CreaturesModule } from '../creatures/index.js';
import { CrewsModule } from '../crews/index.js';
import { EconomyModule } from '../economy/index.js';
import { NotificationsModule } from '../notifications/index.js';
import { LeagueService } from './application/league.service.js';
import { LeagueRepository } from './infrastructure/league.repository.js';
import { LeagueController } from './presentation/league.controller.js';
import { LeagueHooks } from './presentation/league-hooks.js';

@Module({
  imports: [BattlesModule, CreaturesModule, CrewsModule, EconomyModule, NotificationsModule],
  controllers: [LeagueController],
  providers: [LeagueService, LeagueRepository, LeagueHooks],
  // Les saisons lisent le classement (remise à plat, récompense de fin de saison).
  exports: [LeagueRepository],
})
export class LeagueModule {}
