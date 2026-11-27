import { Injectable } from '@nestjs/common';
import type { ActivitySpan, StepHour } from '@runmon/game-core';
import { PrismaService } from '../../../common/database/prisma.service.js';
import type { Prisma } from '../../../generated/prisma/client.js';

type Db = PrismaService | Prisma.TransactionClient;

/** Pas reçus du téléphone (ADR 0028). Chaque requête est filtrée par joueur. */
@Injectable()
export class StepsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Date d'activation ; `null` si désactivés, `undefined` si le joueur n'existe pas. */
  async enabledAt(playerId: string, db: Db = this.prisma): Promise<Date | null | undefined> {
    const player = await db.player.findUnique({
      where: { userId: playerId },
      select: { stepsEnabledAt: true },
    });
    return player ? player.stepsEnabledAt : undefined;
  }

  async setEnabledAt(
    tx: Prisma.TransactionClient,
    playerId: string,
    enabledAt: Date | null,
  ): Promise<void> {
    await tx.player.update({ where: { userId: playerId }, data: { stepsEnabledAt: enabledAt } });
  }

  /**
   * Enregistre des heures ; une heure déjà reçue garde la plus grande des deux valeurs.
   * Les heures doivent être distinctes (une même ligne ne peut être modifiée deux fois).
   */
  async upsertHours(
    tx: Prisma.TransactionClient,
    playerId: string,
    hours: readonly StepHour[],
  ): Promise<void> {
    if (hours.length === 0) return;
    const starts = hours.map((hour) => new Date(hour.hourStartMs).toISOString());
    const counts = hours.map((hour) => hour.count);
    await tx.$executeRaw`
      INSERT INTO step_hours (player_id, hour_start, count)
      SELECT ${playerId}::uuid, hour_start, count
      FROM unnest(${starts}::timestamptz[], ${counts}::int[]) AS t(hour_start, count)
      ON CONFLICT (player_id, hour_start)
      DO UPDATE SET count = GREATEST(step_hours.count, EXCLUDED.count), updated_at = now()`;
  }

  /** Supprime les heures du joueur, toutes ou celles d'avant `before`. */
  async deleteHours(tx: Prisma.TransactionClient, playerId: string, before?: Date): Promise<void> {
    await tx.stepHour.deleteMany({
      where: { playerId, ...(before ? { hourStart: { lt: before } } : {}) },
    });
  }

  async hoursBetween(
    playerId: string,
    from: Date,
    to: Date,
    db: Db = this.prisma,
  ): Promise<StepHour[]> {
    const rows = await db.stepHour.findMany({
      where: { playerId, hourStart: { gte: from, lt: to } },
      select: { hourStart: true, count: true },
    });
    return rows.map((row) => ({ hourStartMs: row.hourStart.getTime(), count: row.count }));
  }

  /**
   * Sorties acceptées du joueur qui touchent `[from, to[`. Lecture seule de la table des
   * sorties, comme les missions : ses heures ne rapportent pas de pas.
   */
  async activitySpans(
    playerId: string,
    from: Date,
    to: Date,
    db: Db = this.prisma,
  ): Promise<ActivitySpan[]> {
    const rows = await db.activity.findMany({
      where: {
        ownerId: playerId,
        status: 'accepted',
        startedAt: { lt: to },
        endedAt: { gt: from },
      },
      select: { startedAt: true, endedAt: true },
    });
    return rows.map((row) => ({
      startedAt: row.startedAt.getTime(),
      endedAt: row.endedAt.getTime(),
    }));
  }
}
