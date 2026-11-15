import { Module } from '@nestjs/common';
import { CreaturesModule } from '../creatures/index.js';
import { EconomyModule } from '../economy/index.js';
import { LeagueModule } from '../league/index.js';
import { SeasonsController } from './seasons.controller.js';
import { SeasonsService } from './seasons.service.js';

/** Module d'agrégation (comme le profil) : pas de couches domain/infrastructure propres. */
@Module({
  imports: [CreaturesModule, EconomyModule, LeagueModule],
  controllers: [SeasonsController],
  providers: [SeasonsService],
})
export class SeasonsModule {}
