import { Injectable, Logger } from '@nestjs/common';
import { decodePolyline, essencesForRun, ranTogether } from '@runmon/game-core';
import { CreaturesRepository, toCreatureState } from '../../creatures/index.js';
import {
  ActivitiesRepository,
  storedGains,
  storedRewards,
} from '../infrastructure/activities.repository.js';

interface Position {
  lat: number;
  lon: number;
}

export interface RunSpan {
  startedAt: number;
  endedAt: number;
}

/**
 * Sorties de groupe (ADR 0016). Deux joueurs ont couru ensemble si leurs sorties
 * se recouvrent dans le temps et suivent le même parcours. Rien n'est révélé sur
 * l'autre joueur : chacun voit seulement que sa sortie compte comme « de groupe ».
 */
@Injectable()
export class GroupRunsService {
  private readonly logger = new Logger(GroupRunsService.name);

  constructor(
    private readonly activities: ActivitiesRepository,
    private readonly creatures: CreaturesRepository,
  ) {}

  /** Sorties déjà enregistrées d'autres joueurs, faites avec celle-ci. */
  async partners(ownerId: string, span: RunSpan, route: readonly Position[]) {
    if (route.length < 2) return [];
    const candidates = await this.activities.overlappingOthers(ownerId, span);
    return candidates.filter((candidate) =>
      ranTogether(
        { ...span, route },
        {
          startedAt: candidate.startedAt.getTime(),
          endedAt: candidate.endedAt.getTime(),
          route: decodePolyline(candidate.polyline),
        },
      ),
    );
  }

  /**
   * Marque une sortie comme sortie de groupe après coup, pour le joueur qui a
   * envoyé la sienne en premier : type Sociable, compteur de la créature qui a
   * couru, Essences. Sans effet si c'est déjà fait. `true` si la sortie a changé.
   */
  credit(ownerId: string, activityId: string): Promise<boolean> {
    return this.creatures.transaction(async (tx) => {
      if (!(await this.creatures.lockPlayer(tx, ownerId))) return false;
      const activity = await this.activities.findOwned(ownerId, activityId, tx);
      if (!activity || activity.status !== 'accepted') return false;
      if (activity.categories.includes('social')) return false;

      const essences = essencesForRun(['social'], activity.creditedXp);
      const rewards = storedRewards(activity);
      await this.activities.markSocial(tx, activity, {
        ...rewards,
        essences: { ...rewards.essences, ...essences },
      });
      await this.creatures.addEssences(tx, ownerId, essences);

      // La créature active au moment de la sortie est la première des gains.
      const runnerId = storedGains(activity)[0]?.creatureId;
      const runner = runnerId ? await this.creatures.findOwned(ownerId, runnerId, tx) : null;
      if (runner) {
        const state = toCreatureState(runner);
        await this.creatures.saveState(tx, ownerId, {
          ...state,
          metrics: { ...state.metrics, groupRuns: state.metrics.groupRuns + 1 },
        });
      }
      return true;
    });
  }

  /**
   * Après l'enregistrement d'une sortie : crédite les partenaires arrivés avant,
   * et cette sortie elle-même si deux envois simultanés ne se sont pas vus. Une
   * erreur ici ne remet pas en cause la sortie, déjà enregistrée.
   */
  async syncAfterCommit(
    ownerId: string,
    activityId: string,
    span: RunSpan,
    route: readonly Position[],
  ): Promise<boolean> {
    try {
      const partners = await this.partners(ownerId, span, route);
      if (partners.length === 0) return false;
      for (const partner of partners) await this.credit(partner.ownerId, partner.id);
      return await this.credit(ownerId, activityId);
    } catch (error) {
      this.logger.warn(
        `Sortie de groupe non synchronisée : ${error instanceof Error ? error.message : 'erreur'}`,
      );
      return false;
    }
  }
}
