import { Injectable } from '@nestjs/common';
import { type Player, PlayerErrorCode } from '@runmon/contracts';
import { restDays, RULES, runsThisWeek, type StarterId, streakWeeks } from '@runmon/game-core';
import { AppError } from '../../common/errors/app-error.js';
import { ActivitiesRepository, STREAK_LOOKBACK_MS } from '../activities/index.js';
import {
  type CreatureRecord,
  CreaturesRepository,
  PlayerAlreadyExistsError,
} from '../creatures/index.js';
import { EconomyService } from '../economy/index.js';

function lastStart(starts: readonly number[]): number | null {
  return starts.length > 0 ? Math.max(...starts) : null;
}

/** Profil de joueur : agrège créatures et sorties, sans règle propre. */
@Injectable()
export class PlayerService {
  constructor(
    private readonly creatures: CreaturesRepository,
    private readonly activities: ActivitiesRepository,
    private readonly economy: EconomyService,
  ) {}

  async get(user: { id: string; displayName: string }): Promise<Player> {
    const now = Date.now();
    const [onboarded, team, counts, summary, essences, economy] = await Promise.all([
      this.creatures.playerExists(user.id),
      this.creatures.listOwned(user.id, 'team'),
      this.creatures.counts(user.id),
      this.activities.playerSummary(user.id, now - STREAK_LOOKBACK_MS),
      this.creatures.essences(user.id),
      this.economy.summary(user.id, new Date(now)),
    ]);
    return {
      displayName: user.displayName,
      onboarded,
      activeCreatureId: team.find((creature) => creature.isActive)?.id ?? null,
      teamCount: counts.team,
      reserveCount: counts.reserve,
      teamMax: RULES.team.max,
      reserveMax: RULES.reserve.max,
      streakWeeks: streakWeeks(summary.recentStarts, now),
      runsThisWeek: runsThisWeek(summary.recentStarts, now),
      // Même règle qu'à l'arrivée d'une sortie : sans sortie récente, le bonus est maximal.
      restDays: restDays(lastStart(summary.recentStarts), now),
      totals: { activities: summary.activities, distanceM: summary.distanceM },
      essences,
      foulees: economy.foulees,
      homeXp: economy.homeXp,
    };
  }

  /** Le starter devient la première créature, active dans l'équipe. */
  async chooseStarter(ownerId: string, speciesId: StarterId): Promise<CreatureRecord> {
    try {
      return await this.creatures.transaction(async (tx) => {
        await this.creatures.createPlayer(tx, ownerId);
        return this.creatures.create(tx, ownerId, { speciesId, location: 'team', isActive: true });
      });
    } catch (error) {
      if (error instanceof PlayerAlreadyExistsError) {
        throw AppError.conflict(
          PlayerErrorCode.AlreadyOnboarded,
          'Vous avez déjà choisi votre starter.',
        );
      }
      throw error;
    }
  }
}
