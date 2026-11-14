import { Module } from '@nestjs/common';
import { ENV, type Env } from '../../config/env.js';
import { CreaturesModule } from '../creatures/index.js';
import { EconomyModule } from '../economy/index.js';
import { ActivitiesService } from './application/activities.service.js';
import { DropsService } from './application/drops.service.js';
import { GroupRunsService } from './application/group-runs.service.js';
import { ActivitiesRepository } from './infrastructure/activities.repository.js';
import {
  NoWeatherProvider,
  OpenMeteoWeatherProvider,
  WeatherProvider,
} from './infrastructure/weather.provider.js';
import {
  NoTerrainProvider,
  OverpassTerrainProvider,
  TerrainProvider,
} from './infrastructure/terrain.provider.js';
import { ActivitiesController, DropsController } from './presentation/activities.controller.js';

@Module({
  imports: [CreaturesModule, EconomyModule],
  controllers: [ActivitiesController, DropsController],
  providers: [
    ActivitiesService,
    DropsService,
    GroupRunsService,
    ActivitiesRepository,
    {
      provide: TerrainProvider,
      inject: [ENV],
      useFactory: (env: Env): TerrainProvider =>
        env.TERRAIN_PROVIDER === 'overpass'
          ? new OverpassTerrainProvider(env.TERRAIN_OVERPASS_URL)
          : new NoTerrainProvider(),
    },
    {
      provide: WeatherProvider,
      inject: [ENV],
      useFactory: (env: Env): WeatherProvider =>
        env.WEATHER_PROVIDER === 'open-meteo'
          ? new OpenMeteoWeatherProvider()
          : new NoWeatherProvider(),
    },
  ],
  exports: [ActivitiesRepository, ActivitiesService],
})
export class ActivitiesModule {}
