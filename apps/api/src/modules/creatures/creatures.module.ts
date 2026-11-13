import { Module } from '@nestjs/common';
import { CreaturesService } from './application/creatures.service.js';
import { CreaturesRepository } from './infrastructure/creatures.repository.js';
import { CreaturesController, SpeciesController } from './presentation/creatures.controller.js';

@Module({
  controllers: [SpeciesController, CreaturesController],
  providers: [CreaturesService, CreaturesRepository],
  exports: [CreaturesRepository],
})
export class CreaturesModule {}
