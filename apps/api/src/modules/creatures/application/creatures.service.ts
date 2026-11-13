import { Injectable } from '@nestjs/common';
import {
  CreatureErrorCode,
  type CreatureLocation,
  type ListCreaturesQuery,
  PlayerErrorCode,
} from '@runmon/contracts';
import { checkEvolution } from '@runmon/game-core';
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

  evolve(ownerId: string, id: string): Promise<CreatureRecord> {
    return this.mutate(ownerId, id, async (tx, creature) => {
      const state = toCreatureState(creature);
      const check = checkEvolution(state);
      if (!check.ok) {
        const reasons = {
          FINAL_STAGE: 'Cette créature est à son stade final.',
          LEVEL_TOO_LOW: 'Niveau insuffisant pour évoluer.',
          CONDITION_NOT_MET: 'La condition de course de l’évolution n’est pas remplie.',
        } as const;
        throw AppError.conflict(CreatureErrorCode.CannotEvolve, reasons[check.reason]);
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
