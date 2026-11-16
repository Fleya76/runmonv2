import { Module } from '@nestjs/common';
import { ENV, type Env } from '../../config/env.js';
import { ActivitiesModule } from '../activities/index.js';
import { CreaturesModule } from '../creatures/index.js';
import { NotificationsModule } from '../notifications/index.js';
import { StravaImporter } from './application/strava-importer.js';
import { StravaService } from './application/strava.service.js';
import { HttpStravaApi } from './infrastructure/http-strava-api.js';
import { MemoryStravaApi } from './infrastructure/memory-strava-api.js';
import { StravaApi } from './infrastructure/strava-api.js';
import { StravaRepository } from './infrastructure/strava.repository.js';
import { StravaController } from './presentation/strava.controller.js';

@Module({
  imports: [ActivitiesModule, CreaturesModule, NotificationsModule],
  controllers: [StravaController],
  providers: [
    StravaService,
    StravaImporter,
    StravaRepository,
    {
      provide: StravaApi,
      inject: [ENV],
      useFactory: (env: Env): StravaApi =>
        env.STRAVA_TRANSPORT === 'memory'
          ? new MemoryStravaApi()
          : new HttpStravaApi(env.STRAVA_CLIENT_ID ?? '', env.STRAVA_CLIENT_SECRET ?? ''),
    },
  ],
  // Les tests lancent l'import eux-mêmes et pilotent le faux Strava.
  exports: [StravaImporter, StravaApi],
})
export class StravaModule {}
