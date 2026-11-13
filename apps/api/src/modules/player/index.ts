import { Module } from '@nestjs/common';
import { ActivitiesModule } from '../activities/index.js';
import { CreaturesModule } from '../creatures/index.js';
import { PlayerController } from './player.controller.js';
import { PlayerService } from './player.service.js';

/** Module trivial (agrégation) : pas de couches domain/infrastructure propres. */
@Module({
  imports: [CreaturesModule, ActivitiesModule],
  controllers: [PlayerController],
  providers: [PlayerService],
})
export class PlayerModule {}
