import { Injectable } from '@nestjs/common';
import {
  CreatureErrorCode,
  type CreatureLocation,
  type ListCreaturesQuery,
  PlayerErrorCode,
} from '@runmon/contracts';
import {
  type BestiaryProgress,
  bestiaryProgress,
  checkEvolution,
  evolutionEssenceCost,
} from '@runmon/game-core';
import type { Prisma } from '../../../generated/prisma/client.js';
import { AppError } from '../../../common/errors/app-error.js';
import { decideActivate, decideMove, type TeamDecision } from '../domain/team.js';
import {
  type CreatureRecord,
  CreaturesRepository,
  toCreatureState,
} from '../infrastructure/creatures.repository.js';

const notFound = () => AppError.notFound(CreatureErrorCode.NotFound, 'Créature introuvable.');

/** Traduit une violation des règles d'équipe en erreur au code stable. */
export function assertTeamDecision(decision: TeamDecision): void {
  if (decision.ok) return;
  switch (decision.violation) {
    case 'TEAM_FULL':
      throw AppError.conflict(CreatureErrorCode.TeamFull, 'Votre équipe est complète (5).');
    case 'RESERVE_FULL':
      throw AppError.conflict(CreatureErrorCode.ReserveFull, 'Votre réserve est pleine (30).');
    case 'ACTIVE_IN_RESERVE':
      throw AppError.conflict(
        CreatureErrorCode.ActiveInReserve,
        'Activez une autre créature avant d’envoyer celle-ci en réserve.',
      );
    case 'NOT_IN_TEAM':
      throw AppError.conflict(
        CreatureErrorCode.NotInTeam,
        'Seule une créature de l’équipe peut être active.',
      );
  }
}

/**
 * Cas d'usage sur les créatures du joueur. Chaque mutation verrouille le joueur
 * (transaction sérialisée) puis relit l'état sous verrou avant de décider.
 */
@Injectable()
export class CreaturesService {
  constructor(private readonly repository: CreaturesRepository) {}

  list(ownerId: string, query: ListCreaturesQuery): Promise<CreatureRecord[]> {
    return this.repository.listOwned(ownerId, query.location);
  }

  /** Bestiaire du joueur (ADR 0030), calculé sans historique dédié. */
  async bestiary(ownerId: string): Promise<BestiaryProgress> {
    const { owned, encountered } = await this.repository.speciesOwnedAndEncountered(ownerId);
    return bestiaryProgress(owned, encountered);
  }

  async get(ownerId: string, id: string): Promise<CreatureRecord> {
    const creature = await this.repository.findOwned(ownerId, id);
    if (!creature) throw notFound();
    return creature;
  }

  activate(ownerId: string, id: string): Promise<CreatureRecord> {
    return this.mutate(ownerId, id, async (tx, creature) => {
      assertTeamDecision(decideActivate(creature));
      if (!creature.isActive) await this.repository.setActive(tx, ownerId, id);
    });
  }

  move(ownerId: string, id: string, location: CreatureLocation): Promise<CreatureRecord> {
    return this.mutate(ownerId, id, async (tx, creature) => {
      const counts = await this.repository.counts(ownerId, tx);
      assertTeamDecision(decideMove(creature, location, counts));
      if (creature.location !== location) {
        await this.repository.setLocation(tx, ownerId, id, location);
      }
    });
  }

  /**
   * Fait évoluer une créature. Avec `useEssences`, une condition de course non
   * remplie peut être payée en Essences du type (ADR 0013) ; le niveau reste exigé.
   */
  evolve(
    ownerId: string,
    id: string,
    options: { useEssences: boolean } = { useEssences: false },
  ): Promise<CreatureRecord> {
    return this.mutate(ownerId, id, async (tx, creature) => {
      const state = toCreatureState(creature);
      const cost = evolutionEssenceCost(state.speciesId);
      const payment =
        options.useEssences && cost
          ? { essences: (await this.repository.essences(ownerId, tx))[cost.type] ?? 0 }
          : undefined;
      const check = checkEvolution(state, payment);
      if (!check.ok) {
        if (check.reason === 'NOT_ENOUGH_ESSENCES') {
          throw AppError.conflict(
            CreatureErrorCode.NotEnoughEssences,
            `Il faut ${cost?.amount ?? 0} Essences pour évoluer sans la condition de course.`,
          );
        }
        const reasons = {
          FINAL_STAGE: 'Cette créature est à son stade final.',
          LEVEL_TOO_LOW: 'Niveau insuffisant pour évoluer.',
          CONDITION_NOT_MET: 'La condition de course de l’évolution n’est pas remplie.',
        } as const;
        throw AppError.conflict(CreatureErrorCode.CannotEvolve, reasons[check.reason]);
      }
      if (check.essenceCost > 0 && cost) {
        // Sous le verrou du joueur, le solde lu plus haut ne peut pas avoir changé.
        if (!(await this.repository.spendEssences(tx, ownerId, cost.type, check.essenceCost))) {
          throw AppError.conflict(
            CreatureErrorCode.NotEnoughEssences,
            `Il faut ${check.essenceCost} Essences pour évoluer sans la condition de course.`,
          );
        }
      }
      // L'évolution conserve XP, niveau, PE et compteurs de course (specs 3.4).
      await this.repository.saveState(tx, ownerId, { ...state, speciesId: check.to.id });
    });
  }

  private async mutate(
    ownerId: string,
    id: string,
    change: (tx: Prisma.TransactionClient, creature: CreatureRecord) => Promise<void>,
  ): Promise<CreatureRecord> {
    return this.repository.transaction(async (tx) => {
      if (!(await this.repository.lockPlayer(tx, ownerId))) {
        // Sans starter, le joueur n'a aucune créature : même réponse qu'une créature inexistante.
        throw notFound();
      }
      const creature = await this.repository.findOwned(ownerId, id, tx);
      if (!creature) throw notFound();
      await change(tx, creature);
      const updated = await this.repository.findOwned(ownerId, id, tx);
      if (!updated) throw notFound();
      return updated;
    });
  }
}

export const playerNotOnboarded = () =>
  AppError.conflict(PlayerErrorCode.NotOnboarded, 'Choisissez d’abord votre starter.');
