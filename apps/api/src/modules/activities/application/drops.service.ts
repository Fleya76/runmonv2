import { Injectable } from '@nestjs/common';
import { type ClaimDropRequest, DropErrorCode } from '@runmon/contracts';
import { AppError } from '../../../common/errors/app-error.js';
import {
  assertTeamDecision,
  type CreatureRecord,
  CreaturesRepository,
  decideAdd,
} from '../../creatures/index.js';
import { ActivitiesRepository, type DropRecord } from '../infrastructure/activities.repository.js';

const notFound = () => AppError.notFound(DropErrorCode.NotFound, 'Rencontre introuvable.');

@Injectable()
export class DropsService {
  constructor(
    private readonly activities: ActivitiesRepository,
    private readonly creatures: CreaturesRepository,
  ) {}

  listPending(ownerId: string): Promise<DropRecord[]> {
    return this.activities.listDrops(ownerId, 'pending');
  }

  /**
   * Garde (équipe ou réserve) ou relâche la créature rencontrée. La capture
   * démarre au niveau 1 ; elle progressera avec la part d'équipe de l'XP.
   */
  claim(
    ownerId: string,
    dropId: string,
    decision: ClaimDropRequest['decision'],
  ): Promise<{ drop: DropRecord; creature: CreatureRecord | null }> {
    return this.creatures.transaction(async (tx) => {
      if (!(await this.creatures.lockPlayer(tx, ownerId))) throw notFound();
      const drop = await this.activities.findDrop(ownerId, dropId, tx);
      if (!drop) throw notFound();
      if (drop.status !== 'pending') {
        throw AppError.conflict(DropErrorCode.AlreadyResolved, 'Cette rencontre est déjà résolue.');
      }

      let creature: CreatureRecord | null = null;
      if (decision !== 'release') {
        assertTeamDecision(decideAdd(decision, await this.creatures.counts(ownerId, tx)));
        creature = await this.creatures.create(tx, ownerId, {
          speciesId: drop.speciesId,
          location: decision,
          isActive: false,
        });
      }
      const resolved = await this.activities.resolveDrop(tx, ownerId, dropId, {
        status: creature ? 'kept' : 'released',
        creatureId: creature?.id ?? null,
      });
      if (!resolved) throw notFound();
      return { drop: resolved, creature };
    });
  }
}
