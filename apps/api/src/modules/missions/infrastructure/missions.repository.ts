import { Injectable } from '@nestjs/common';
import type { DayStats, WeekStats } from '@runmon/game-core';
import { PrismaService } from '../../../common/database/prisma.service.js';
import type { Prisma } from '../../../generated/prisma/client.js';

type Db = PrismaService | Prisma.TransactionClient;

const DAY_MS = 24 * 3600 * 1000;

/** Missions quotidiennes stockées, et statistiques du jour dont dépend leur avancement. */
@Injectable()
export class MissionsRepository {
  constructor(private readonly prisma: PrismaService) {}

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
    const [distance, battlesPlayed, battlesWon, duelsPlayed, duelsWon] = await Promise.all([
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
    ]);
    return {
      distanceM: distance._sum.distanceM ?? 0,
      battlesPlayed,
      battlesWon,
      duelsPlayed,
      duelsWon,
    };
  }

  /** Ce que le joueur a fait depuis `since` (début de la semaine). */
  async weekStats(playerId: string, since: Date, db: Db = this.prisma): Promise<WeekStats> {
    const [runs, duelsWon, battlesWon] = await Promise.all([
      db.activity.aggregate({
        where: { ownerId: playerId, status: 'accepted', startedAt: { gte: since } },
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
