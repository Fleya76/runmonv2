import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../common/database/prisma.service.js';
import type { Prisma } from '../../../generated/prisma/client.js';

type Db = PrismaService | Prisma.TransactionClient;

export type LedgerResource = 'foulees' | 'home_xp';

export interface LedgerMovement {
  resource: LedgerResource;
  amount: number;
  reason: string;
  /** Unique par joueur : rejouer le même mouvement ne l'écrit qu'une fois. */
  key: string;
}

/** Registre des gains et dépenses, et solde de Foulées. */
@Injectable()
export class EconomyRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Écrit un mouvement ; `false` s'il existait déjà. `ON CONFLICT DO NOTHING` :
   * un doublon ne fait pas échouer la transaction en cours.
   */
  async record(
    tx: Prisma.TransactionClient,
    playerId: string,
    movement: LedgerMovement,
  ): Promise<boolean> {
    const { count } = await tx.ledgerEntry.createMany({
      data: [{ playerId, ...movement }],
      skipDuplicates: true,
    });
    return count === 1;
  }

  /** Ajoute (ou retire) des Foulées ; `false` si le solde ne suffit pas. */
  async addFoulees(
    tx: Prisma.TransactionClient,
    playerId: string,
    amount: number,
  ): Promise<boolean> {
    const { count } = await tx.player.updateMany({
      where: { userId: playerId, ...(amount < 0 ? { foulees: { gte: -amount } } : {}) },
      data: { foulees: { increment: amount } },
    });
    return count === 1;
  }

  async foulees(playerId: string, db: Db = this.prisma): Promise<number> {
    const player = await db.player.findUnique({
      where: { userId: playerId },
      select: { foulees: true },
    });
    return player?.foulees ?? 0;
  }

  async exists(playerId: string, key: string, db: Db = this.prisma): Promise<boolean> {
    return (await db.ledgerEntry.count({ where: { playerId, key } })) > 0;
  }

  /** Total d'une ressource enregistré sous des clés qui commencent par `prefix`. */
  async sumByKeyPrefix(
    playerId: string,
    resource: LedgerResource,
    prefix: string,
    db: Db = this.prisma,
  ): Promise<number> {
    const total = await db.ledgerEntry.aggregate({
      where: { playerId, resource, key: { startsWith: prefix } },
      _sum: { amount: true },
    });
    return total._sum.amount ?? 0;
  }

  /** Total d'une ressource enregistré depuis `since`. */
  async sumSince(
    playerId: string,
    resource: LedgerResource,
    since: Date,
    db: Db = this.prisma,
  ): Promise<number> {
    const total = await db.ledgerEntry.aggregate({
      where: { playerId, resource, createdAt: { gte: since } },
      _sum: { amount: true },
    });
    return total._sum.amount ?? 0;
  }
}
