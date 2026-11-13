import { Injectable } from '@nestjs/common';
import { type ClaimDropRequest, DropErrorCode } from '@runmon/contracts';
import { AppError } from '../../../common/errors/app-error.js';
import {
  assertTeamDecision,
  type CreatureRecord,
  CreaturesRepository,
  decideAdd,
} from '../../creatures/index.js';
import {
  ActivitiesRepository,
  type DropRecord,
  OPEN_DROP_STATUSES,
} from '../infrastructure/activities.repository.js';

const notFound = () => AppError.notFound(DropErrorCode.NotFound, 'Rencontre introuvable.');

@Injectable()
export class DropsService {
  constructor(
    private readonly activities: ActivitiesRepository,
    private readonly creatures: CreaturesRepository,
  ) {}

  /** Rencontres à affronter, et créatures capturées à placer. */
  listPending(ownerId: string): Promise<DropRecord[]> {
    return this.activities.listDrops(ownerId, OPEN_DROP_STATUSES);
  }

  /**
   * Garde (équipe ou réserve) une créature capturée en combat, ou relâche une
   * rencontre, affrontée ou non. La créature gardée démarre au niveau 1 ; elle
   * progressera avec la part d'équipe de l'XP.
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
      if (!OPEN_DROP_STATUSES.includes(drop.status)) {
        throw AppError.conflict(DropErrorCode.AlreadyResolved, 'Cette rencontre est déjà résolue.');
      }
      if (decision !== 'release' && drop.status !== 'captured') {
        throw AppError.conflict(
          DropErrorCode.NotCaptured,
          'Affrontez et capturez cette créature avant de la garder.',
        );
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
      const resolved = await this.activities.resolveDrop(tx, ownerId, dropId, [drop.status], {
        status: creature ? 'kept' : 'released',
        creatureId: creature?.id ?? null,
      });
      if (!resolved) throw notFound();
      return { drop: resolved, creature };
    });
  }
}
