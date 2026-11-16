import { Module } from '@nestjs/common';
import { NotificationsService } from './application/notifications.service.js';
import { PushDispatcher } from './application/push-dispatcher.js';
import { NotificationsRepository } from './infrastructure/notifications.repository.js';
import { NotificationsController } from './presentation/notifications.controller.js';

@Module({
  controllers: [NotificationsController],
  providers: [NotificationsService, NotificationsRepository, PushDispatcher],
  // La ligue et la carte notifient leurs défenseurs ; les tests lancent l'envoi eux-mêmes.
  exports: [NotificationsService, PushDispatcher],
})
export class NotificationsModule {}
