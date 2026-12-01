import { Injectable } from '@nestjs/common';
import {
  NOTIFICATION_CATEGORIES,
  type NotificationSettings,
  PlayerErrorCode,
  type RegisterPushDeviceRequest,
} from '@runmon/contracts';
import { AppError } from '../../../common/errors/app-error.js';
import type { Prisma } from '../../../generated/prisma/client.js';
import { type Notice, NOTICE_CATEGORY } from '../domain/notices.js';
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

  /** Catégories reçues ; tout est activé par défaut, y compris avant le starter. */
  async settings(playerId: string): Promise<NotificationSettings> {
    const muted = (await this.notifications.muted(playerId)) ?? [];
    return toSettings(muted);
  }

  async updateSettings(
    playerId: string,
    settings: NotificationSettings,
  ): Promise<NotificationSettings> {
    const muted = NOTIFICATION_CATEGORIES.filter((category) => !settings[category]);
    if (!(await this.notifications.setMuted(playerId, muted))) {
      throw AppError.conflict(PlayerErrorCode.NotOnboarded, 'Choisissez d’abord votre starter.');
    }
    return toSettings(muted);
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
    // Catégorie coupée par le joueur (ADR 0033) : rien n'est mis en file.
    const muted = (await this.notifications.muted(playerId, tx)) ?? [];
    if (muted.includes(NOTICE_CATEGORY[notice.kind])) return;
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

function toSettings(muted: readonly string[]): NotificationSettings {
  const on = (category: (typeof NOTIFICATION_CATEGORIES)[number]) => !muted.includes(category);
  return {
    battles: on('battles'),
    territory: on('territory'),
    crew: on('crew'),
    imports: on('imports'),
    reminders: on('reminders'),
  };
}
