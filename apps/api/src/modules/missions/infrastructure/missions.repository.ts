import { Injectable } from '@nestjs/common';
import { type DayStats, eligibleSteps, RULES, type WeekStats } from '@runmon/game-core';
import { PrismaService } from '../../../common/database/prisma.service.js';
import type { Prisma } from '../../../generated/prisma/client.js';

type Db = PrismaService | Prisma.TransactionClient;

const DAY_MS = 24 * 3600 * 1000;

/** Missions quotidiennes stockées, et statistiques du jour dont dépend leur avancement. */
@Injectable()
export class MissionsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Date d'activation des pas (ADR 0028) ; `null` si désactivés. */
  async stepsEnabledAt(playerId: string, db: Db = this.prisma): Promise<Date | null> {
    const player = await db.player.findUnique({
      where: { userId: playerId },
      select: { stepsEnabledAt: true },
    });
    return player?.stepsEnabledAt ?? null;
  }

  /**
   * Distance médiane d'une sortie acceptée pendant les 4 semaines avant `before`,
   * ou `null` avec moins de 3 sorties (missions à la mesure du joueur, règles v6).
   */
  async typicalRunM(playerId: string, before: Date, db: Db = this.prisma): Promise<number | null> {
    const { lookbackDays, minRuns } = RULES.missions.adaptive;
    const since = new Date(before.getTime() - lookbackDays * DAY_MS);
    const [row] = await db.$queryRaw<{ runs: bigint; median: number | null }[]>`
      SELECT count(*) AS runs,
             percentile_cont(0.5) WITHIN GROUP (ORDER BY distance_m) AS median
      FROM activities
      WHERE owner_id = ${playerId}::uuid AND status = 'accepted'
        AND started_at >= ${since} AND started_at < ${before}`;
    if (!row || Number(row.runs) < minRuns || row.median === null) return null;
    return Math.round(row.median);
  }

  /** Distance hebdomadaire moyenne des 4 semaines avant `weekStart` ; `null` sans sortie. */
  async typicalWeekM(
    playerId: string,
    weekStart: Date,
    db: Db = this.prisma,
  ): Promise<number | null> {
    const weeks = RULES.missions.adaptive.lookbackDays / 7;
    const total = await db.activity.aggregate({
      where: {
        ownerId: playerId,
        status: 'accepted',
        startedAt: { gte: new Date(weekStart.getTime() - weeks * 7 * DAY_MS), lt: weekStart },
      },
      _sum: { distanceM: true },
      _count: { _all: true },
    });
    if (total._count._all === 0) return null;
    return Math.round((total._sum.distanceM ?? 0) / weeks);
  }

  /** Crée les missions d'un jour si elles n'existent pas encore (sans écraser un remplacement). */
  async ensureDay(
    tx: Prisma.TransactionClient,
    playerId: string,
    day: Date,
    missionIds: readonly string[],
  ): Promise<void> {
    await tx.dailyMission.createMany({
      data: missionIds.map((missionId, slot) => ({ playerId, day, slot, missionId })),
      skipDuplicates: true,
    });
  }

  listDays(playerId: string, days: readonly Date[], db: Db = this.prisma) {
    return db.dailyMission.findMany({
      where: { playerId, day: { in: [...days] } },
      orderBy: [{ day: 'desc' }, { slot: 'asc' }],
    });
  }

  find(playerId: string, day: Date, slot: number, db: Db = this.prisma) {
    return db.dailyMission.findUnique({
      where: { playerId_day_slot: { playerId, day, slot } },
    });
  }

  /** Marque une mission réclamée ; `false` si elle l'était déjà. */
  async claim(
    tx: Prisma.TransactionClient,
    playerId: string,
    day: Date,
    slot: number,
    now: Date,
  ): Promise<boolean> {
    const { count } = await tx.dailyMission.updateMany({
      where: { playerId, day, slot, claimedAt: null },
      data: { claimedAt: now },
    });
    return count === 1;
  }

  replace(
    tx: Prisma.TransactionClient,
    playerId: string,
    day: Date,
    slot: number,
    missionId: string,
  ) {
    return tx.dailyMission.update({
      where: { playerId_day_slot: { playerId, day, slot } },
      data: { missionId, rerolled: true },
    });
  }

  /**
   * Ce que le joueur a fait pendant un jour UTC. L'avancement des missions se
   * calcule ici, à la lecture : rien à synchroniser quand une sortie ou un combat
   * se termine, et aucun compteur à corrompre.
   */
  async dayStats(playerId: string, day: Date, db: Db = this.prisma): Promise<DayStats> {
    const window = { gte: day, lt: new Date(day.getTime() + DAY_MS) };
    const dayEnd = window.lt;
    const [distance, battlesPlayed, battlesWon, duelsPlayed, duelsWon, hours, spans] =
      await Promise.all([
        db.activity.aggregate({
          where: { ownerId: playerId, status: 'accepted', startedAt: window },
          _sum: { distanceM: true },
        }),
        db.battle.count({ where: { ownerId: playerId, status: 'finished', finishedAt: window } }),
        db.battle.count({
          where: {
            ownerId: playerId,
            status: 'finished',
            finishedAt: window,
            result: { in: ['won', 'captured', 'escaped'] },
          },
        }),
        db.duel.count({ where: { attackerId: playerId, resolvedAt: window } }),
        db.duel.count({ where: { attackerId: playerId, resolvedAt: window, result: 'won' } }),
        // Pas quotidiens (ADR 0028) : heures du jour, moins celles touchées par une sortie.
        db.stepHour.findMany({
          where: { playerId, hourStart: window },
          select: { hourStart: true, count: true },
        }),
        db.activity.findMany({
          where: {
            ownerId: playerId,
            status: 'accepted',
            startedAt: { lt: dayEnd },
            endedAt: { gt: day },
          },
          select: { startedAt: true, endedAt: true },
        }),
      ]);
    return {
      distanceM: distance._sum.distanceM ?? 0,
      battlesPlayed,
      battlesWon,
      duelsPlayed,
      duelsWon,
      steps: eligibleSteps(
        hours.map((hour) => ({ hourStartMs: hour.hourStart.getTime(), count: hour.count })),
        spans.map((span) => ({
          startedAt: span.startedAt.getTime(),
          endedAt: span.endedAt.getTime(),
        })),
      ),
    };
  }

  /**
   * Ce que le joueur a fait entre `since` (début de la semaine) et `until` (sa fin).
   * La borne haute écarte une sortie datée dans le futur par le client.
   */
  async weekStats(
    playerId: string,
    since: Date,
    until: Date,
    db: Db = this.prisma,
  ): Promise<WeekStats> {
    const [runs, duelsWon, battlesWon] = await Promise.all([
      db.activity.aggregate({
        where: { ownerId: playerId, status: 'accepted', startedAt: { gte: since, lt: until } },
        _sum: { distanceM: true },
        _count: { _all: true },
      }),
      // Classés seulement : les duels hors quota et les défis amicaux sont illimités.
      db.duel.count({
        where: { attackerId: playerId, ranked: true, result: 'won', resolvedAt: { gte: since } },
      }),
      db.battle.count({
        where: {
          ownerId: playerId,
          status: 'finished',
          finishedAt: { gte: since },
          result: { in: ['won', 'captured', 'escaped'] },
        },
      }),
    ]);
    return {
      distanceM: runs._sum.distanceM ?? 0,
      runs: runs._count._all,
      duelsWon,
      battlesWon,
    };
  }
}
