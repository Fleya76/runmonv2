import { Injectable } from '@nestjs/common';
import { type BuyEssencesRequest, ShopErrorCode } from '@runmon/contracts';
import { type Essences, RULES } from '@runmon/game-core';
import { AppError } from '../../../common/errors/app-error.js';
import { CreaturesRepository, playerNotOnboarded } from '../../creatures/index.js';
import { EconomyRepository } from '../infrastructure/economy.repository.js';

export interface PurchaseResult {
  foulees: number;
  essences: Essences;
  cost: number;
}

/** Prix d'un achat d'Essences, en Foulées. */
export function essencesCost(amount: number): number {
  return amount * RULES.foulees.essencePrice;
}

/**
 * Boutique de Foulées : le seul usage de la monnaie gagnée en jouant. On n'y achète
 * que des Essences, qui remplacent une condition d'évolution, jamais le niveau.
 */
@Injectable()
export class ShopService {
  constructor(
    private readonly economy: EconomyRepository,
    private readonly creatures: CreaturesRepository,
  ) {}

  async shop(playerId: string) {
    return {
      essencePrice: RULES.foulees.essencePrice,
      foulees: await this.economy.foulees(playerId),
    };
  }

  buyEssences(playerId: string, request: BuyEssencesRequest): Promise<PurchaseResult> {
    const cost = essencesCost(request.amount);
    return this.creatures.transaction(async (tx) => {
      if (!(await this.creatures.lockPlayer(tx, playerId))) throw playerNotOnboarded();
      // Achat déjà fait (nouvel envoi après une coupure réseau) : rien n'est débité deux fois.
      const fresh = await this.economy.record(tx, playerId, {
        resource: 'foulees',
        amount: -cost,
        reason: 'shop:essences',
        key: `shop:essences:${request.clientId}`,
      });
      if (fresh) {
        if (!(await this.economy.addFoulees(tx, playerId, -cost))) {
          throw AppError.conflict(
            ShopErrorCode.NotEnoughFoulees,
            'Pas assez de Foulées pour cet achat.',
          );
        }
        await this.creatures.addEssences(tx, playerId, { [request.type]: request.amount });
      }
      return {
        foulees: await this.economy.foulees(playerId, tx),
        essences: await this.creatures.essences(playerId, tx),
        cost,
      };
    });
  }
}
