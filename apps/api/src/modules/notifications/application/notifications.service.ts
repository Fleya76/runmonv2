import { Injectable } from '@nestjs/common';
import type { RegisterPushDeviceRequest } from '@runmon/contracts';
import type { Prisma } from '../../../generated/prisma/client.js';
import type { Notice } from '../domain/notices.js';
import { NotificationsRepository } from '../infrastructure/notifications.repository.js';

/**
 * Notifications push (ADR 0022). Les autres modules appellent `notify` dans la
 * transaction de l'événement ; le répartiteur envoie après coup.
 */
@Injectable()
export class NotificationsService {
  constructor(private readonly notifications: NotificationsRepository) {}

  registerDevice(playerId: string, request: RegisterPushDeviceRequest): Promise<void> {
    return this.notifications.upsertDevice(playerId, request.token, request.platform);
  }

  unregisterDevice(playerId: string, token: string): Promise<void> {
    return this.notifications.removeDevice(playerId, token);
  }

  /**
   * Met une notification en file, dans la transaction de l'événement : si elle
   * est annulée, rien n'est envoyé. Rien n'est écrit pour un joueur sans
   * appareil, ni pendant le délai d'attente du même genre de notification.
   */
  async notify(
    tx: Prisma.TransactionClient,
    playerId: string,
    notice: Notice,
    now: Date,
  ): Promise<void> {
    if (!(await this.notifications.hasDevice(tx, playerId))) return;
    if (
      notice.cooldownMs > 0 &&
      (await this.notifications.sentSince(
        tx,
        playerId,
        notice.kind,
        new Date(now.getTime() - notice.cooldownMs),
      ))
    ) {
      return;
    }
    await this.notifications.enqueue(tx, playerId, notice, now);
  }
}
