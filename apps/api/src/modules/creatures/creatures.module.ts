import { Module } from '@nestjs/common';
import { CreaturesService } from './application/creatures.service.js';
import { CreaturesRepository } from './infrastructure/creatures.repository.js';
import {
  BestiaryController,
  CreaturesController,
  SpeciesController,
} from './presentation/creatures.controller.js';

@Module({
  controllers: [SpeciesController, BestiaryController, CreaturesController],
  providers: [CreaturesService, CreaturesRepository],
  exports: [CreaturesRepository],
})
export class CreaturesModule {}
