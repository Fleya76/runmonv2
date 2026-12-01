import { Module } from '@nestjs/common';
import { CreaturesModule } from '../creatures/index.js';
import { EconomyService } from './application/economy.service.js';
import { ShopService } from './application/shop.service.js';
import { EconomyRepository } from './infrastructure/economy.repository.js';
import { ShopController } from './presentation/shop.controller.js';

/** Monnaie et registre ; le solde se lit sur le profil, la boutique dépense les Foulées. */
@Module({
  imports: [CreaturesModule],
  controllers: [ShopController],
  providers: [EconomyService, EconomyRepository, ShopService],
  exports: [EconomyService],
})
export class EconomyModule {}
