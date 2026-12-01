import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { RULES, streakState, weekIndex } from '@runmon/game-core';
import { PrismaService } from '../../common/database/prisma.service.js';
import { ENV, type Env } from '../../config/env.js';
import { notices, NotificationsService } from '../notifications/index.js';

const DAY_MS = 24 * 3600 * 1000;
const WEEK_MS = 7 * DAY_MS;
/** Le 5 janvier 1970 était un lundi : origine des semaines (voir `weekIndex`). */
const MONDAY_EPOCH_MS = 4 * DAY_MS;
const BATCH = 500;

/**
 * Rappels à envoyer à cette heure (ADR 0033). Jamais la nuit : de 8 h à 18 h UTC
 * (9 h à 19 h en France l'hiver). La série se rappelle le samedi ; la créature
 * reposée les autres jours, pour ne jamais envoyer deux rappels le même jour.
 */
export function remindersDue(now: Date): { streak: boolean; rested: boolean } {
  const hour = now.getUTCHours();
  if (hour < 8 || hour >= 18) return { streak: false, rested: false };
  const saturday = now.getUTCDay() === 6;
  return { streak: saturday, rested: !saturday };
}

export interface ReminderReport {
  streak: number;
  rested: number;
}

/**
 * Tour des rappels : met en file les notifications utiles (série en danger, bonus
 * de repos au maximum). File, anti-spam et catégories coupées sont ceux de
 * `NotificationsService` : un rappel rejoué n'est envoyé qu'une fois.
 */
@Injectable()
export class RemindersScheduler implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger('Reminders');
  private timer: NodeJS.Timeout | undefined;
  private running: Promise<ReminderReport> | undefined;

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  onApplicationBootstrap(): void {
    const interval = this.env.REMINDER_INTERVAL_MS;
    if (interval === 0) return;
    this.timer = setInterval(() => {
      this.run().catch((error: unknown) => this.logger.error(String(error)));
    }, interval);
    this.timer.unref();
  }

  async onApplicationShutdown(): Promise<void> {
    clearInterval(this.timer);
    await this.running;
  }

  /** Un tour ; un seul à la fois dans ce processus. */
  run(now = new Date()): Promise<ReminderReport> {
    this.running ??= this.tick(now).finally(() => {
      this.running = undefined;
    });
    return this.running;
  }

  private async tick(now: Date): Promise<ReminderReport> {
    const due = remindersDue(now);
    return {
      streak: due.streak ? await this.streakAtRisk(now) : 0,
      rested: due.rested ? await this.rested(now) : 0,
    };
  }

  /** Semaine précédente active (série en cours), semaine en cours encore incomplète. */
  private async streakAtRisk(now: Date): Promise<number> {
    const week = weekIndex(now.getTime());
    const weekStart = new Date(MONDAY_EPOCH_MS + week * WEEK_MS);
    const previousStart = new Date(weekStart.getTime() - WEEK_MS);
    const candidates = await this.prisma.$queryRaw<{ player_id: string; current: bigint }[]>`
      SELECT a.owner_id AS player_id,
             count(*) FILTER (WHERE a.started_at >= ${weekStart}) AS current
      FROM activities a
      WHERE a.status = 'accepted' AND a.started_at >= ${previousStart} AND a.started_at <= ${now}
        AND EXISTS (SELECT 1 FROM push_devices d WHERE d.player_id = a.owner_id)
      GROUP BY a.owner_id
      HAVING count(*) FILTER (WHERE a.started_at < ${weekStart}) >= 2
         AND count(*) FILTER (WHERE a.started_at >= ${weekStart}) < 2
      LIMIT ${BATCH}`;
    let queued = 0;
    for (const candidate of candidates) {
      const starts = await this.prisma.activity.findMany({
        where: {
          ownerId: candidate.player_id,
          status: 'accepted',
          startedAt: { gte: new Date(now.getTime() - 10 * WEEK_MS), lte: now },
        },
        select: { startedAt: true },
      });
      const { weeks: streak, restWeeks } = streakState(
        starts.map((row) => row.startedAt.getTime()),
        now.getTime(),
      );
      // Rien en jeu sans série, ni quand une semaine de repos la protège (ADR 0035) :
      // le rappel ne pousse pas à courir un coureur blessé ou en vacances.
      if (streak === 0 || restWeeks > 0) continue;
      const notice = notices.streakAtRisk({
        playerId: candidate.player_id,
        week,
        streakWeeks: streak,
        missing: 2 - Number(candidate.current),
      });
      await this.prisma.$transaction((tx) =>
        this.notifications.notify(tx, candidate.player_id, notice, now),
      );
      queued += 1;
    }
    return queued;
  }

  /** Dernière sortie il y a deux jours pleins : le bonus de repos est à son maximum. */
  private async rested(now: Date): Promise<number> {
    const { maxDays, perDay } = RULES.restBonus;
    const today = Math.floor(now.getTime() / DAY_MS);
    const dayStart = new Date((today - maxDays - 1) * DAY_MS);
    const dayEnd = new Date(dayStart.getTime() + DAY_MS);
    const rows = await this.prisma.$queryRaw<{ player_id: string; activity_id: string }[]>`
      SELECT last.owner_id AS player_id, last.id AS activity_id
      FROM (
        SELECT DISTINCT ON (a.owner_id) a.owner_id, a.id, a.started_at
        FROM activities a
        WHERE a.status = 'accepted'
          AND EXISTS (SELECT 1 FROM push_devices d WHERE d.player_id = a.owner_id)
        ORDER BY a.owner_id, a.started_at DESC
      ) last
      WHERE last.started_at >= ${dayStart} AND last.started_at < ${dayEnd}
      LIMIT ${BATCH}`;
    const bonusPercent = Math.round(perDay * maxDays * 100);
    for (const row of rows) {
      const notice = notices.rested({
        playerId: row.player_id,
        lastActivityId: row.activity_id,
        bonusPercent,
      });
      await this.prisma.$transaction((tx) =>
        this.notifications.notify(tx, row.player_id, notice, now),
      );
    }
    return rows.length;
  }
}
