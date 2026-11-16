import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { ACTIVITY_MAX_POINTS, ActivityErrorCode, PlayerErrorCode } from '@runmon/contracts';
import { thinTrack } from '@runmon/game-core';
import { PrismaService } from '../../../common/database/prisma.service.js';
import { AppError } from '../../../common/errors/app-error.js';
import { ENV, type Env } from '../../../config/env.js';
import { ActivitiesService } from '../../activities/index.js';
import { notices, NotificationsService } from '../../notifications/index.js';
import { importableKind, toTrackPoints } from '../domain/strava-rules.js';
import { StravaApi, StravaApiError } from '../infrastructure/strava-api.js';
import { type ClaimedImport, StravaRepository } from '../infrastructure/strava.repository.js';
import { StravaRevokedError, StravaService } from './strava.service.js';

const BATCH = 10;
const STALE_MS = 10 * 60 * 1000;
export const MAX_IMPORT_ATTEMPTS = 5;
/** Limite de débit de Strava atteinte : fenêtre de 15 minutes. */
const RATE_LIMIT_PAUSE_MS = 15 * 60 * 1000;

export interface ImportReport {
  imported: number;
  skipped: number;
  retried: number;
  failed: number;
}

type Outcome =
  | { status: 'done'; activityId: string }
  | { status: 'skipped'; reason: string }
  | { status: 'retry'; reason: string; notBefore?: Date };

/**
 * Importe les activités Strava en file (ADR 0026) : lit l'activité et sa trace
 * chez Strava, puis la fait passer par l'ingestion commune (anti-triche,
 * plafonds, doublons). Sûr avec plusieurs instances (`SKIP LOCKED`).
 */
@Injectable()
export class StravaImporter implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger('StravaImporter');
  private timer: NodeJS.Timeout | undefined;
  private running: Promise<ImportReport> | undefined;

  constructor(
    private readonly strava: StravaRepository,
    private readonly service: StravaService,
    private readonly api: StravaApi,
    private readonly activities: ActivitiesService,
    private readonly notifications: NotificationsService,
    private readonly prisma: PrismaService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  onApplicationBootstrap(): void {
    const interval = this.env.STRAVA_IMPORT_INTERVAL_MS;
    if (interval === 0 || !this.service.available) return;
    this.timer = setInterval(() => this.kick(), interval);
    this.timer.unref();
  }

  async onApplicationShutdown(): Promise<void> {
    clearInterval(this.timer);
    await this.running;
  }

  /** Lance un tour en arrière-plan (après une synchronisation), sauf en tests. */
  kick(): void {
    if (this.env.STRAVA_IMPORT_INTERVAL_MS === 0 || this.running) return;
    this.run().catch((error: unknown) => this.logger.error(String(error)));
  }

  /** Un tour d'import ; un seul à la fois dans ce processus. */
  run(now = new Date()): Promise<ImportReport> {
    this.running ??= this.runBatch(now).finally(() => {
      this.running = undefined;
    });
    return this.running;
  }

  private async runBatch(now: Date): Promise<ImportReport> {
    const report: ImportReport = { imported: 0, skipped: 0, retried: 0, failed: 0 };
    const claimed = await this.strava.claim(now, new Date(now.getTime() - STALE_MS), BATCH);
    for (const job of claimed) {
      const outcome = await this.importOne(job, now);
      if (outcome.status === 'done') {
        await this.strava.finish(job.id, 'done', { activityId: outcome.activityId });
        report.imported += 1;
      } else if (outcome.status === 'skipped') {
        await this.strava.finish(job.id, 'skipped', { reason: outcome.reason });
        report.skipped += 1;
      } else if (job.attempts >= MAX_IMPORT_ATTEMPTS) {
        await this.strava.finish(job.id, 'failed', { reason: outcome.reason });
        report.failed += 1;
      } else {
        await this.strava.finish(job.id, 'pending', {
          reason: outcome.reason,
          notBefore: outcome.notBefore,
        });
        report.retried += 1;
      }
    }
    return report;
  }

  private async importOne(job: ClaimedImport, now: Date): Promise<Outcome> {
    const connection = await this.strava.findConnection(job.playerId);
    if (!connection) return { status: 'skipped', reason: 'compte Strava délié' };
    try {
      const token = await this.service.accessToken(connection, now);
      const activity = await this.api.getActivity(token, job.stravaActivityId);
      const kind = importableKind(activity);
      if (!kind) return { status: 'skipped', reason: `sport non importé (${activity.sportType})` };
      const streams = await this.api.getStreams(token, job.stravaActivityId);
      const points = thinTrack(toTrackPoints(activity.startDate, streams), ACTIVITY_MAX_POINTS);
      if (points.length < 2) return { status: 'skipped', reason: 'sans trace GPS' };

      const record = await this.activities.ingest(
        job.playerId,
        { source: 'strava', externalId: String(job.stravaActivityId), kind, points },
        now,
      );
      if (record.status === 'accepted') {
        await this.prisma.$transaction((tx) =>
          this.notifications.notify(
            tx,
            job.playerId,
            notices.stravaImported({
              activityId: record.id,
              distanceM: record.distanceM,
              xp: record.creditedXp,
            }),
            now,
          ),
        );
      }
      return { status: 'done', activityId: record.id };
    } catch (error) {
      return this.failure(error, now);
    }
  }

  private failure(error: unknown, now: Date): Outcome {
    if (error instanceof StravaRevokedError) {
      return { status: 'skipped', reason: 'accès révoqué sur Strava' };
    }
    if (error instanceof AppError) {
      if (error.code === ActivityErrorCode.ImportOutOfRange) {
        return { status: 'skipped', reason: 'sortie de plus de 30 jours' };
      }
      if (error.code === PlayerErrorCode.NotOnboarded) {
        return { status: 'skipped', reason: 'joueur sans starter' };
      }
    }
    if (error instanceof StravaApiError) {
      if (error.status === 404) return { status: 'skipped', reason: 'activité introuvable' };
      if (error.rateLimited) {
        return {
          status: 'retry',
          reason: 'limite de débit Strava',
          notBefore: new Date(now.getTime() + RATE_LIMIT_PAUSE_MS),
        };
      }
    }
    const reason = error instanceof Error ? error.message : String(error);
    this.logger.warn(`Import Strava à réessayer : ${reason}`);
    return { status: 'retry', reason };
  }
}
