import { randomInt } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import {
  BattleErrorCode,
  type BattleTurnRequest,
  DropErrorCode,
  weatherSchema,
} from '@runmon/contracts';
import {
  type BattleRun,
  BattleRuleError,
  battleCreature,
  type BattleState,
  RULES_VERSION,
  type TurnActions,
  wildCreature,
  wildResult,
} from '@runmon/game-core';
import { AppError } from '../../../common/errors/app-error.js';
import type { Prisma } from '../../../generated/prisma/client.js';
import { ActivitiesRepository } from '../../activities/index.js';
import { CreaturesRepository, playerNotOnboarded, toCreatureState } from '../../creatures/index.js';
import {
  type BattleSetup,
  finishIdle,
  isExpired,
  nextDeadline,
  playCommand,
  replay,
} from '../domain/battle-session.js';
import {
  type BattleRecord,
  BattlesRepository,
  toSetup,
} from '../infrastructure/battles.repository.js';

/** Un combat stocké et son état rejoué : de quoi répondre au client. */
export interface BattleView {
  record: BattleRecord;
  run: BattleRun;
}

const battleNotFound = () => AppError.notFound(BattleErrorCode.NotFound, 'Combat introuvable.');
const dropNotFound = () => AppError.notFound(DropErrorCode.NotFound, 'Rencontre introuvable.');

function view(record: BattleRecord): BattleView {
  return { record, run: replay(toSetup(record)) };
}

@Injectable()
export class BattlesService {
  constructor(
    private readonly battles: BattlesRepository,
    private readonly drops: ActivitiesRepository,
    private readonly creatures: CreaturesRepository,
  ) {}

  /**
   * Engage le combat contre la créature d'un drop (rencontre sauvage), ou
   * renvoie celui déjà engagé : un double appel ne crée pas deux combats.
   */
  startForDrop(ownerId: string, dropId: string, now = new Date()): Promise<BattleView> {
    return this.creatures.transaction(async (tx) => {
      if (!(await this.creatures.lockPlayer(tx, ownerId))) throw playerNotOnboarded();
      const drop = await this.drops.findDrop(ownerId, dropId, tx);
      if (!drop) throw dropNotFound();
      const existing = await this.battles.findByDrop(ownerId, dropId, tx);
      if (existing) return this.settleIfExpired(tx, ownerId, existing, now);
      if (drop.status !== 'pending') {
        throw AppError.conflict(DropErrorCode.AlreadyResolved, 'Cette rencontre est déjà résolue.');
      }
      const active = await this.creatures.findActive(ownerId, tx);
      if (!active) {
        throw AppError.conflict(
          BattleErrorCode.NoActiveCreature,
          'Choisissez une créature active pour combattre.',
        );
      }

      const player = battleCreature(active.id, toCreatureState(active));
      const weather = weatherSchema.safeParse(
        await this.drops.activityWeather(ownerId, drop.activityId, tx),
      );
      const record = await this.battles.create(tx, ownerId, {
        mode: 'wild',
        dropId,
        // Tirée par le serveur : le client ne peut pas choisir l'aléa du combat.
        seed: randomInt(0, 2 ** 31),
        rulesVersion: RULES_VERSION,
        clearSky: weather.success && weather.data.condition === 'clear',
        teams: {
          a: { creatures: [player] },
          b: { creatures: [wildCreature(drop.speciesId, player.level)] },
        },
        expiresAt: nextDeadline(now),
      });
      return view(record);
    });
  }

  /** Un combat et son journal ; un combat abandonné est d'abord terminé en combat rapide. */
  async get(ownerId: string, battleId: string, now = new Date()): Promise<BattleView> {
    const record = await this.battles.findOwned(ownerId, battleId);
    if (!record) throw battleNotFound();
    if (record.status !== 'active' || !isExpired(record.expiresAt, now)) return view(record);
    return this.creatures.transaction(async (tx) => {
      await this.creatures.lockPlayer(tx, ownerId);
      const fresh = await this.battles.findOwned(ownerId, battleId, tx);
      if (!fresh) throw battleNotFound();
      return this.settleIfExpired(tx, ownerId, fresh, now);
    });
  }

  /**
   * Joue l'action du joueur (specs 4.5). `step` rend l'appel idempotent : une
   * action déjà jouée (réseau coupé, double appui) est ignorée.
   */
  play(
    ownerId: string,
    battleId: string,
    request: BattleTurnRequest,
    now = new Date(),
  ): Promise<BattleView> {
    return this.creatures.transaction(async (tx) => {
      if (!(await this.creatures.lockPlayer(tx, ownerId))) throw battleNotFound();
      const found = await this.battles.findOwned(ownerId, battleId, tx);
      if (!found) throw battleNotFound();
      const current = await this.settleIfExpired(tx, ownerId, found, now);
      const { record } = current;

      if (request.step < record.step) return current;
      if (record.status === 'finished') {
        throw AppError.conflict(BattleErrorCode.Ended, 'Ce combat est terminé.');
      }
      if (request.step !== record.step) {
        throw AppError.conflict(
          BattleErrorCode.StepMismatch,
          'Le combat a avancé : rechargez-le avant de jouer.',
        );
      }

      const setup = toSetup(record);
      let played;
      try {
        played = playCommand(setup, current.run.state, request.action);
      } catch (error) {
        if (error instanceof BattleRuleError) {
          throw AppError.conflict(error.code, 'Action impossible dans l’état du combat.');
        }
        throw error;
      }
      return this.persist(tx, ownerId, record, setup, played.turns, played.state, now);
    });
  }

  private async settleIfExpired(
    tx: Prisma.TransactionClient,
    ownerId: string,
    record: BattleRecord,
    now: Date,
  ): Promise<BattleView> {
    const current = view(record);
    if (record.status !== 'active' || !isExpired(record.expiresAt, now)) return current;
    const setup = toSetup(record);
    const played = finishIdle(setup, current.run.state);
    return this.persist(tx, ownerId, record, setup, played.turns, played.state, now);
  }

  private async persist(
    tx: Prisma.TransactionClient,
    ownerId: string,
    record: BattleRecord,
    setup: BattleSetup,
    turns: TurnActions[],
    state: BattleState,
    now: Date,
  ): Promise<BattleView> {
    const result = wildResult(state);
    const finished = state.outcome !== null;
    const saved = await this.battles.saveProgress(tx, ownerId, record.id, record.step, {
      turns: [...setup.turns, ...turns],
      status: finished ? 'finished' : 'active',
      result: finished ? result : null,
      expiresAt: finished ? null : nextDeadline(now),
      finishedAt: finished ? now : null,
    });
    if (!saved) {
      throw AppError.conflict(BattleErrorCode.StepMismatch, 'Le combat a avancé entre-temps.');
    }
    if (finished && record.dropId) {
      // Capturée : à placer en équipe ou en réserve ; sinon la créature est partie.
      await this.drops.resolveDrop(tx, ownerId, record.dropId, ['pending'], {
        status: result === 'captured' ? 'captured' : 'fled',
      });
    }
    return view(saved);
  }
}
