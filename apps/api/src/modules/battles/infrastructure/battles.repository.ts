import { Injectable } from '@nestjs/common';
import type { BattleAction, BattleCreatureInput } from '@runmon/game-core';
import { z } from 'zod';
import { PrismaService } from '../../../common/database/prisma.service.js';
import {
  type Battle,
  type BattleResult,
  type BattleStatus,
  Prisma,
} from '../../../generated/prisma/client.js';
import type { BattleSetup } from '../domain/battle-session.js';

export type BattleRecord = Battle;

type Db = PrismaService | Prisma.TransactionClient;

// Le JSON stocké est relu avec validation : jamais de cast d'une colonne Json.
const creatureInputSchema = z.object({
  id: z.string(),
  speciesId: z.string(),
  level: z.number().int(),
  stats: z.object({
    hp: z.number().int(),
    atk: z.number().int(),
    spd: z.number().int(),
    def: z.number().int(),
  }),
  moves: z.array(z.string()),
});
const teamsSchema = z.object({
  a: z.object({ creatures: z.array(creatureInputSchema) }),
  b: z.object({ creatures: z.array(creatureInputSchema) }),
});
const actionSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('move'), move: z.string() }),
  z.object({ kind: z.literal('switch'), to: z.number().int() }),
  z.object({ kind: z.literal('capture') }),
  z.object({ kind: z.literal('forfeit') }),
]);
const turnsSchema = z.array(z.object({ a: actionSchema.nullable(), b: actionSchema.nullable() }));

/** Relit la configuration d'un combat stocké ; une donnée corrompue est une erreur serveur. */
export function toSetup(record: BattleRecord): BattleSetup {
  return {
    mode: record.mode,
    opponentProfile: record.opponentProfile,
    seed: record.seed,
    rulesVersion: record.rulesVersion,
    clearSky: record.clearSky,
    teams: teamsSchema.parse(record.teams),
    turns: turnsSchema.parse(record.turns),
  };
}

function creatureJson(creature: BattleCreatureInput): Prisma.InputJsonObject {
  return {
    id: creature.id,
    speciesId: creature.speciesId,
    level: creature.level,
    stats: { ...creature.stats },
    moves: [...creature.moves],
  };
}

function teamsJson(teams: BattleSetup['teams']): Prisma.InputJsonObject {
  return {
    a: { creatures: teams.a.creatures.map(creatureJson) },
    b: { creatures: teams.b.creatures.map(creatureJson) },
  };
}

function actionJson(action: BattleAction | null): Prisma.InputJsonObject | null {
  return action === null ? null : { ...action };
}

function turnsJson(turns: BattleSetup['turns']): Prisma.InputJsonArray {
  return turns.map((turn) => ({ a: actionJson(turn.a), b: actionJson(turn.b) }));
}

export interface BattleProgress {
  turns: BattleSetup['turns'];
  status: BattleStatus;
  result: BattleResult | null;
  expiresAt: Date | null;
  finishedAt: Date | null;
}

/** Accès aux combats, toujours filtré par propriétaire. */
@Injectable()
export class BattlesRepository {
  constructor(private readonly prisma: PrismaService) {}

  findOwned(ownerId: string, id: string, db: Db = this.prisma) {
    return db.battle.findFirst({ where: { id, ownerId } });
  }

  /** Combat terminé (siège ou duel) dont `defenderId` était le défenseur : lecture seule. */
  findDefended(defenderId: string, id: string, db: Db = this.prisma) {
    return db.battle.findFirst({
      where: {
        id,
        status: 'finished',
        OR: [
          { mode: 'siege', siege: { defenderId } },
          { mode: 'duel', duel: { defenderId } },
          { mode: 'assault', assault: { defenderId } },
        ],
      },
    });
  }

  findByDrop(ownerId: string, dropId: string, db: Db = this.prisma) {
    return db.battle.findFirst({ where: { dropId, ownerId } });
  }

  findBySiege(ownerId: string, siegeId: string, db: Db = this.prisma) {
    return db.battle.findFirst({ where: { siegeId, ownerId } });
  }

  create(
    tx: Prisma.TransactionClient,
    ownerId: string,
    data: Omit<BattleSetup, 'turns'> & {
      dropId?: string | null;
      siegeId?: string | null;
      duelId?: string | null;
      assaultId?: string | null;
      expiresAt: Date;
    },
  ) {
    return tx.battle.create({
      data: {
        ownerId,
        mode: data.mode,
        opponentProfile: data.opponentProfile,
        dropId: data.dropId ?? null,
        siegeId: data.siegeId ?? null,
        duelId: data.duelId ?? null,
        assaultId: data.assaultId ?? null,
        seed: data.seed,
        rulesVersion: data.rulesVersion,
        clearSky: data.clearSky,
        teams: teamsJson(data.teams),
        turns: [],
        expiresAt: data.expiresAt,
      },
    });
  }

  /**
   * Enregistre les actions jouées. `fromStep` garde contre une écriture
   * concurrente (déjà exclue par le verrou du joueur) : `null` si le combat a
   * changé entre-temps.
   */
  async saveProgress(
    tx: Prisma.TransactionClient,
    ownerId: string,
    id: string,
    fromStep: number,
    progress: BattleProgress,
  ) {
    const { count } = await tx.battle.updateMany({
      where: { id, ownerId, step: fromStep },
      data: {
        turns: turnsJson(progress.turns),
        step: progress.turns.length,
        status: progress.status,
        result: progress.result,
        expiresAt: progress.expiresAt,
        finishedAt: progress.finishedAt,
      },
    });
    return count === 1 ? this.findOwned(ownerId, id, tx) : null;
  }
}
