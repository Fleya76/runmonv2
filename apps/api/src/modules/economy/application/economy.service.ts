import { Injectable } from '@nestjs/common';
import { addXp, homeXpGrant, RULES } from '@runmon/game-core';
import type { Prisma } from '../../../generated/prisma/client.js';
import { CreaturesRepository, toCreatureState } from '../../creatures/index.js';
import { EconomyRepository } from '../infrastructure/economy.repository.js';

const DAY_MS = 24 * 3600 * 1000;

/** Début du jour UTC de `now` : la fenêtre des plafonds et quotas quotidiens. */
export function utcDayStart(now: Date): Date {
  return new Date(Math.floor(now.getTime() / DAY_MS) * DAY_MS);
}

/**
 * Monnaie et XP gagnée sans courir (ADR 0014). Chaque mouvement porte une clé :
 * une opération rejouée n'est créditée qu'une fois.
 */
@Injectable()
export class EconomyService {
  constructor(
    private readonly economy: EconomyRepository,
    private readonly creatures: CreaturesRepository,
  ) {}

  /** Crédite des Foulées ; renvoie le montant réellement crédité (0 si déjà fait). */
  async creditFoulees(
    tx: Prisma.TransactionClient,
    playerId: string,
    amount: number,
    reason: string,
    key: string,
  ): Promise<number> {
    if (amount <= 0) return 0;
    const fresh = await this.economy.record(tx, playerId, {
      resource: 'foulees',
      amount,
      reason,
      key,
    });
    if (!fresh) return 0;
    await this.economy.addFoulees(tx, playerId, amount);
    return amount;
  }

  /**
   * Donne de l'XP à la créature active, dans la limite du plafond quotidien.
   * L'appelant tient le verrou du joueur. Renvoie l'XP réellement accordée.
   */
  async grantHomeXp(
    tx: Prisma.TransactionClient,
    playerId: string,
    requested: number,
    reason: string,
    key: string,
    now: Date,
  ): Promise<number> {
    const today = await this.economy.sumSince(playerId, 'home_xp', utcDayStart(now), tx);
    const amount = homeXpGrant(requested, today);
    const active = amount > 0 ? await this.creatures.findActive(playerId, tx) : null;
    if (!active) return 0;
    const fresh = await this.economy.record(tx, playerId, {
      resource: 'home_xp',
      amount,
      reason,
      key,
    });
    if (!fresh) return 0;
    const state = toCreatureState(active);
    await this.creatures.saveState(tx, playerId, { ...state, xp: addXp(state.xp, amount) });
    return amount;
  }

  /**
   * Foulées et XP « Partout » réellement créditées sous des clés qui commencent
   * par `prefix` (ex. `duel:<id>:`) : les gains d'une opération, plafonds compris.
   */
  async gainsByKeyPrefix(
    playerId: string,
    prefix: string,
    db?: Prisma.TransactionClient,
  ): Promise<{ foulees: number; xp: number }> {
    const [foulees, xp] = await Promise.all([
      this.economy.sumByKeyPrefix(playerId, 'foulees', prefix, db),
      this.economy.sumByKeyPrefix(playerId, 'home_xp', prefix, db),
    ]);
    return { foulees, xp };
  }

  /** XP « Partout » accordée sous des clés qui commencent par `prefix` (ex. `steps:<jour>:`). */
  homeXpByKeyPrefix(
    playerId: string,
    prefix: string,
    db?: Prisma.TransactionClient,
  ): Promise<number> {
    return this.economy.sumByKeyPrefix(playerId, 'home_xp', prefix, db);
  }

  /** Un mouvement de cette clé a-t-il déjà été enregistré ? */
  hasEntry(playerId: string, key: string): Promise<boolean> {
    return this.economy.exists(playerId, key);
  }

  /** Solde et XP du jour, pour le profil. */
  async summary(playerId: string, now: Date) {
    const [foulees, today] = await Promise.all([
      this.economy.foulees(playerId),
      this.economy.sumSince(playerId, 'home_xp', utcDayStart(now)),
    ]);
    return { foulees, homeXp: { today, cap: RULES.homeXp.dailyCap } };
  }
}
