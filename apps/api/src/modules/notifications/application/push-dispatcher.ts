import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { PushSender, type PushMessage } from '../../../common/push/push-sender.js';
import { ENV, type Env } from '../../../config/env.js';
import { NotificationsRepository } from '../infrastructure/notifications.repository.js';

const BATCH = 100;
/** Au-delà, une notification réservée par un envoi interrompu est reprise. */
const STALE_MS = 5 * 60 * 1000;
/** Après autant d'envois ratés (service injoignable), on abandonne. */
export const MAX_ATTEMPTS = 5;
const RETENTION_MS = 30 * 24 * 3600 * 1000;

export interface DispatchReport {
  sent: number;
  skipped: number;
  retried: number;
  failed: number;
}

/**
 * Envoie la file des notifications push, à intervalle régulier (ADR 0022).
 * Sûr avec plusieurs instances de l'API (réservation `SKIP LOCKED`) et après un
 * arrêt brutal (reprise des réservations anciennes). Un envoi raté est réessayé
 * au tour suivant, `MAX_ATTEMPTS` fois au plus.
 */
@Injectable()
export class PushDispatcher implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger('PushDispatcher');
  private timer: NodeJS.Timeout | undefined;
  private running: Promise<DispatchReport> | undefined;

  constructor(
    private readonly notifications: NotificationsRepository,
    private readonly sender: PushSender,
    @Inject(ENV) private readonly env: Env,
  ) {}

  onApplicationBootstrap(): void {
    const interval = this.env.PUSH_DISPATCH_INTERVAL_MS;
    if (interval === 0) return;
    this.timer = setInterval(() => void this.tick(), interval);
    // Ne retient pas le processus à l'arrêt.
    this.timer.unref();
  }

  async onApplicationShutdown(): Promise<void> {
    clearInterval(this.timer);
    await this.running;
  }

  private async tick(): Promise<void> {
    if (this.running) return;
    try {
      await this.dispatch();
    } catch (error) {
      this.logger.error(error instanceof Error ? error.message : String(error));
    }
  }

  /** Un tour d'envoi ; un seul à la fois dans ce processus. */
  dispatch(now = new Date()): Promise<DispatchReport> {
    this.running ??= this.dispatchBatch(now).finally(() => {
      this.running = undefined;
    });
    return this.running;
  }

  private async dispatchBatch(now: Date): Promise<DispatchReport> {
    const report: DispatchReport = { sent: 0, skipped: 0, retried: 0, failed: 0 };
    await this.notifications.purge(new Date(now.getTime() - RETENTION_MS));
    const claimed = await this.notifications.claim(now, new Date(now.getTime() - STALE_MS), BATCH);
    if (claimed.length === 0) return report;

    const devices = await this.notifications.devicesOf([
      ...new Set(claimed.map((n) => n.playerId)),
    ]);
    const messages: { notificationId: string; message: PushMessage }[] = [];
    const noDevice: string[] = [];
    for (const notification of claimed) {
      const tokens = devices.filter((device) => device.playerId === notification.playerId);
      if (tokens.length === 0) noDevice.push(notification.id);
      for (const { token } of tokens) {
        messages.push({
          notificationId: notification.id,
          message: {
            to: token,
            title: notification.title,
            body: notification.body,
            data: {
              kind: notification.kind,
              ...(notification.url ? { url: notification.url } : {}),
            },
          },
        });
      }
    }
    await this.notifications.finish(noDevice, 'skipped', now);
    report.skipped += noDevice.length;
    if (messages.length === 0) return report;

    const withDevices = [...new Set(messages.map((m) => m.notificationId))];
    let tickets;
    try {
      tickets = await this.sender.send(messages.map((m) => m.message));
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      this.logger.warn(`Envoi des notifications impossible : ${reason}`);
      const exhausted = claimed.filter(
        (n) => withDevices.includes(n.id) && n.attempts >= MAX_ATTEMPTS,
      );
      const retry = withDevices.filter((id) => !exhausted.some((n) => n.id === id));
      await this.notifications.finish(retry, 'pending', now, reason);
      await this.notifications.finish(
        exhausted.map((n) => n.id),
        'failed',
        now,
        reason,
      );
      report.retried += retry.length;
      report.failed += exhausted.length;
      return report;
    }

    // Une notification est envoyée si au moins un appareil l'a acceptée.
    const delivered = new Set<string>();
    const errors = new Map<string, string>();
    const gone: string[] = [];
    for (const [index, { notificationId, message }] of messages.entries()) {
      const ticket = tickets[index];
      if (!ticket) continue;
      if (ticket.ok) delivered.add(notificationId);
      else {
        errors.set(notificationId, ticket.error);
        if (ticket.deviceGone) gone.push(message.to);
      }
    }
    await this.notifications.removeTokens(gone);
    const sent = withDevices.filter((id) => delivered.has(id));
    const failed = withDevices.filter((id) => !delivered.has(id));
    await this.notifications.finish(sent, 'sent', now);
    for (const id of failed) {
      await this.notifications.finish([id], 'failed', now, errors.get(id) ?? null);
    }
    if (gone.length > 0) this.logger.log(`${gone.length} appareil(s) désinscrit(s) par Expo`);
    report.sent += sent.length;
    report.failed += failed.length;
    return report;
  }
}
