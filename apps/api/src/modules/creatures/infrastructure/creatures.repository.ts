import { Injectable } from '@nestjs/common';
import { runMetricsSchema } from '@runmon/contracts';
import {
  type CreatureState,
  ELEMENT_TYPES,
  type ElementType,
  EMPTY_RUN_METRICS,
  type Essences,
  levelForXp,
  type RunMetrics,
} from '@runmon/game-core';
import { PrismaService } from '../../../common/database/prisma.service.js';
import { type Creature, type CreatureLocation, Prisma } from '../../../generated/prisma/client.js';
import type { TeamCounts } from '../domain/team.js';

export type CreatureRecord = Creature;

/** Client Prisma, ou transaction en cours. */
export type Db = PrismaService | Prisma.TransactionClient;

export class PlayerAlreadyExistsError extends Error {}

/** État de jeu d'une créature stockée, au format des règles de `@runmon/game-core`. */
export function toCreatureState(record: CreatureRecord): CreatureState & { id: string } {
  const parsed = runMetricsSchema.partial().safeParse(record.metrics);
  return {
    id: record.id,
    speciesId: record.speciesId,
    xp: record.xp,
    trainingPoints: { hp: record.tpHp, atk: record.tpAtk, spd: record.tpSpd, def: record.tpDef },
    metrics: { ...EMPTY_RUN_METRICS, ...(parsed.success ? parsed.data : {}) },
  };
}

function metricsJson(metrics: RunMetrics): Prisma.InputJsonObject {
  return Object.fromEntries(Object.entries(metrics));
}

/** Colonnes à écrire pour un état de jeu ; le niveau est toujours dérivé de l'XP. */
export function stateColumns(state: CreatureState) {
  return {
    speciesId: state.speciesId,
    xp: state.xp,
    level: levelForXp(state.xp),
    tpHp: state.trainingPoints.hp,
    tpAtk: state.trainingPoints.atk,
    tpSpd: state.trainingPoints.spd,
    tpDef: state.trainingPoints.def,
    metrics: metricsJson(state.metrics),
  };
}

/**
 * Accès aux créatures et au profil de joueur. Chaque méthode exige le
 * propriétaire : impossible de lire ou modifier la créature d'un autre compte.
 */
@Injectable()
export class CreaturesRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Exécute `fn` dans une transaction. */
  transaction<T>(fn: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    return this.prisma.$transaction(fn);
  }

  /**
   * Verrouille la ligne du joueur jusqu'à la fin de la transaction : toutes les
   * mutations de jeu d'un même joueur sont ainsi sérialisées. `false` si le
   * joueur n'a pas encore choisi son starter.
   */
  async lockPlayer(tx: Prisma.TransactionClient, ownerId: string): Promise<boolean> {
    const rows = await tx.$queryRaw<{ user_id: string }[]>`
      SELECT user_id FROM players WHERE user_id = ${ownerId}::uuid FOR UPDATE`;
    return rows.length === 1;
  }

  async playerExists(ownerId: string): Promise<boolean> {
    return (await this.prisma.player.count({ where: { userId: ownerId } })) === 1;
  }

  /** Crée le profil de joueur ; échoue si le starter a déjà été choisi. */
  async createPlayer(tx: Prisma.TransactionClient, ownerId: string): Promise<void> {
    try {
      await tx.player.create({ data: { userId: ownerId } });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new PlayerAlreadyExistsError();
      }
      throw error;
    }
  }

  /** Solde d'Essences du joueur, par type (ADR 0013). */
  async essences(ownerId: string, db: Db = this.prisma): Promise<Essences> {
    const rows = await db.playerEssence.findMany({ where: { playerId: ownerId } });
    const essences: Essences = {};
    for (const row of rows) {
      const type = ELEMENT_TYPES.find((known) => known === row.type);
      if (type && row.amount > 0) essences[type] = row.amount;
    }
    return essences;
  }

  /** Crédite des Essences ; à appeler sous le verrou du joueur. */
  async addEssences(tx: Prisma.TransactionClient, ownerId: string, gained: Essences) {
    for (const type of ELEMENT_TYPES) {
      const amount = gained[type] ?? 0;
      if (amount <= 0) continue;
      await tx.playerEssence.upsert({
        where: { playerId_type: { playerId: ownerId, type } },
        create: { playerId: ownerId, type, amount },
        update: { amount: { increment: amount } },
      });
    }
  }

  /**
   * Dépense des Essences d'un type ; `false` si le solde ne suffit pas. Le CHECK
   * `amount >= 0` garantit qu'aucune dépense ne crée de dette, même concurrente.
   */
  async spendEssences(
    tx: Prisma.TransactionClient,
    ownerId: string,
    type: ElementType,
    amount: number,
  ): Promise<boolean> {
    const { count } = await tx.playerEssence.updateMany({
      where: { playerId: ownerId, type, amount: { gte: amount } },
      data: { amount: { decrement: amount } },
    });
    return count === 1;
  }

  /** Équipe d'abord (active en tête), puis réserve, de la plus ancienne à la plus récente. */
  listOwned(ownerId: string, location?: CreatureLocation, db: Db = this.prisma) {
    return db.creature.findMany({
      where: { ownerId, ...(location ? { location } : {}) },
      orderBy: [{ location: 'asc' }, { isActive: 'desc' }, { id: 'asc' }],
    });
  }

  findOwned(ownerId: string, id: string, db: Db = this.prisma) {
    return db.creature.findFirst({ where: { id, ownerId } });
  }

  /**
   * Espèces des créatures possédées et des rencontres (toutes issues confondues),
   * pour le Bestiaire. Bornées par la taille du catalogue : `GROUP BY` côté base.
   */
  async speciesOwnedAndEncountered(
    ownerId: string,
  ): Promise<{ owned: string[]; encountered: string[] }> {
    const [owned, encountered] = await Promise.all([
      this.prisma.creature.groupBy({ by: ['speciesId'], where: { ownerId } }),
      this.prisma.drop.groupBy({ by: ['speciesId'], where: { ownerId } }),
    ]);
    return {
      owned: owned.map((row) => row.speciesId),
      encountered: encountered.map((row) => row.speciesId),
    };
  }

  /** Créature active du joueur (celle qui court et combat), s'il en a une. */
  findActive(ownerId: string, db: Db = this.prisma) {
    return db.creature.findFirst({ where: { ownerId, isActive: true } });
  }

  async counts(ownerId: string, db: Db = this.prisma): Promise<TeamCounts> {
    const groups = await db.creature.groupBy({
      by: ['location'],
      where: { ownerId },
      _count: { _all: true },
    });
    const count = (location: CreatureLocation) =>
      groups.find((group) => group.location === location)?._count._all ?? 0;
    return { team: count('team'), reserve: count('reserve') };
  }

  create(
    db: Db,
    ownerId: string,
    data: { speciesId: string; location: CreatureLocation; isActive: boolean },
  ) {
    return db.creature.create({
      data: {
        ownerId,
        speciesId: data.speciesId,
        location: data.location,
        isActive: data.isActive,
        metrics: metricsJson(EMPTY_RUN_METRICS),
      },
    });
  }

  /** Met à jour l'état de jeu ; `null` si la créature n'appartient pas à ce compte. */
  async saveState(db: Db, ownerId: string, state: CreatureState & { id: string }) {
    const { count } = await db.creature.updateMany({
      where: { id: state.id, ownerId },
      data: stateColumns(state),
    });
    return count === 1 ? this.findOwned(ownerId, state.id, db) : null;
  }

  async setLocation(db: Db, ownerId: string, id: string, location: CreatureLocation) {
    await db.creature.updateMany({ where: { id, ownerId }, data: { location } });
  }

  /** Désactive l'ancienne créature active puis active la nouvelle (index unique partiel). */
  async setActive(db: Db, ownerId: string, id: string) {
    await db.creature.updateMany({
      where: { ownerId, isActive: true, NOT: { id } },
      data: { isActive: false },
    });
    await db.creature.updateMany({ where: { id, ownerId }, data: { isActive: true } });
  }
}
