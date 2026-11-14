import { Module } from '@nestjs/common';
import { CreaturesModule } from '../creatures/index.js';
import { EconomyService } from './application/economy.service.js';
import { EconomyRepository } from './infrastructure/economy.repository.js';

/** Monnaie et registre : pas de route propre, le solde se lit sur le profil. */
@Module({
  imports: [CreaturesModule],
  providers: [EconomyService, EconomyRepository],
  exports: [EconomyService],
})
export class EconomyModule {}
