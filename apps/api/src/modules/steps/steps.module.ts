import { Module } from '@nestjs/common';
import { CreaturesModule } from '../creatures/index.js';
import { EconomyModule } from '../economy/index.js';
import { StepsService } from './application/steps.service.js';
import { StepsRepository } from './infrastructure/steps.repository.js';
import { StepsController } from './presentation/steps.controller.js';

/** Pas quotidiens comptés par le téléphone (ADR 0028). */
@Module({
  imports: [CreaturesModule, EconomyModule],
  controllers: [StepsController],
  providers: [StepsService, StepsRepository],
})
export class StepsModule {}
