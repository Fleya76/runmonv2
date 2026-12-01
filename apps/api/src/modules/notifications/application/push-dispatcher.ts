import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { PushSender, type PushMessage } from '../../../common/push/push-sender.js';
import { ENV, type Env } from '../../../config/env.js';
import {
  CONFLICT_DAILY_CAP,
  CONFLICT_KINDS,
  conflictDigest,
  isConflictKind,
  isQuietHour,
  NIGHT_HELD_KINDS,
} from '../domain/quiet-hours.js';
import {
  type ClaimedNotification,
  NotificationsRepository,
} from '../infrastructure/notifications.repository.js';

const BATCH = 100;
/** Au-delà, une notification réservée par un envoi interrompu est reprise. */
const STALE_MS = 5 * 60 * 1000;
/** Après autant d'envois ratés (service injoignable), on abandonne. */
export const MAX_ATTEMPTS = 5;
const DAY_MS = 24 * 3600 * 1000;
const RETENTION_MS = 30 * DAY_MS;

/** Ce qui part en un message : une notification, ou un résumé de plusieurs alertes de conflit. */
interface OutgoingGroup {
  playerId: string;
  ids: string[];
  kind: string;
  title: string;
  body: string;
  url: string | null;
}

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
    // Heures calmes (ADR 0035) : conflits et nouvelles d'équipe restent en file jusqu'au matin.
    const held = isQuietHour(now) ? NIGHT_HELD_KINDS : [];
    const claimed = await this.notifications.claim(
      now,
      new Date(now.getTime() - STALE_MS),
      BATCH,
      held,
    );
    if (claimed.length === 0) return report;

    const groups = await this.groupConflicts(claimed, now);
    if (groups.length === 0) return report;
    const devices = await this.notifications.devicesOf([...new Set(groups.map((g) => g.playerId))]);
    const messages: { notificationIds: string[]; message: PushMessage }[] = [];
    const noDevice: string[] = [];
    for (const group of groups) {
      const tokens = devices.filter((device) => device.playerId === group.playerId);
      if (tokens.length === 0) noDevice.push(...group.ids);
      for (const { token } of tokens) {
        messages.push({
          notificationIds: group.ids,
          message: {
            to: token,
            title: group.title,
            body: group.body,
            data: { kind: group.kind, ...(group.url ? { url: group.url } : {}) },
          },
        });
      }
    }
    await this.notifications.finish(noDevice, 'skipped', now);
    report.skipped += noDevice.length;
    if (messages.length === 0) return report;

    const withDevices = [...new Set(messages.flatMap((m) => m.notificationIds))];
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

    // Une notification est envoyée si au moins un appareil a accepté son message.
    const delivered = new Set<string>();
    const errors = new Map<string, string>();
    const gone: string[] = [];
    for (const [index, { notificationIds, message }] of messages.entries()) {
      const ticket = tickets[index];
      if (!ticket) continue;
      for (const id of notificationIds) {
        if (ticket.ok) delivered.add(id);
        else errors.set(id, ticket.error);
      }
      if (!ticket.ok && ticket.deviceGone) gone.push(message.to);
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

  /**
   * Un message par notification, sauf pour les alertes de conflit (ADR 0035) :
   * plusieurs en attente pour un joueur partent en un seul résumé, et celles d'un
   * joueur qui en a déjà reçu `CONFLICT_DAILY_CAP` en 24 h retournent en file.
   */
  private async groupConflicts(
    claimed: readonly ClaimedNotification[],
    now: Date,
  ): Promise<OutgoingGroup[]> {
    const conflicts = claimed.filter((n) => isConflictKind(n.kind));
    const sentToday = await this.notifications.sentSinceByPlayer(
      [...new Set(conflicts.map((n) => n.playerId))],
      CONFLICT_KINDS,
      new Date(now.getTime() - DAY_MS),
    );
    const capped = conflicts.filter((n) => (sentToday.get(n.playerId) ?? 0) >= CONFLICT_DAILY_CAP);
    await this.notifications.release(capped.map((n) => n.id));

    const groups: OutgoingGroup[] = claimed
      .filter((n) => !isConflictKind(n.kind))
      .map((n) => ({
        playerId: n.playerId,
        ids: [n.id],
        kind: n.kind,
        title: n.title,
        body: n.body,
        url: n.url,
      }));
    const byPlayer = new Map<string, ClaimedNotification[]>();
    for (const notification of conflicts) {
      if (capped.includes(notification)) continue;
      byPlayer.set(notification.playerId, [
        ...(byPlayer.get(notification.playerId) ?? []),
        notification,
      ]);
    }
    for (const [playerId, items] of byPlayer) {
      const [only] = items;
      if (items.length === 1 && only) {
        groups.push({
          playerId,
          ids: [only.id],
          kind: only.kind,
          title: only.title,
          body: only.body,
          url: only.url,
        });
        continue;
      }
      const digest = conflictDigest(items.map((n) => n.kind).filter(isConflictKind));
      groups.push({ playerId, ids: items.map((n) => n.id), kind: 'conflict-digest', ...digest });
    }
    return groups;
  }
}
