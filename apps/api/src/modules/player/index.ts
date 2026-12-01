import { Module } from '@nestjs/common';
import { ActivitiesModule } from '../activities/index.js';
import { CreaturesModule } from '../creatures/index.js';
import { EconomyModule } from '../economy/index.js';
import { NotificationsModule } from '../notifications/index.js';
import { AnalyticsRepository } from './analytics.repository.js';
import { PlayerController } from './player.controller.js';
import { PlayerService } from './player.service.js';
import { RemindersScheduler } from './reminders.js';

/**
 * Profil (agrégation), mesure de rétention et rappels : pas de couches
 * domain/infrastructure propres.
 */
@Module({
  imports: [CreaturesModule, ActivitiesModule, EconomyModule, NotificationsModule],
  controllers: [PlayerController],
  providers: [PlayerService, AnalyticsRepository, RemindersScheduler],
})
export class PlayerModule {}
export { PlayerService } from './player.service.js';
export { RemindersScheduler } from './reminders.js';
