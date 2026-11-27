import { Injectable } from '@nestjs/common';
import { SeasonErrorCode } from '@runmon/contracts';
import {
  legendaryQuestDone,
  legendaryQuestPoints,
  RULES,
  seasonEndMs,
  seasonIndex,
  seasonLegendary,
  seasonReward,
  seasonStartMs,
} from '@runmon/game-core';
import { AppError } from '../../common/errors/app-error.js';
import { PrismaService } from '../../common/database/prisma.service.js';
import type { Prisma } from '../../generated/prisma/client.js';
import {
  assertTeamDecision,
  type CreatureRecord,
  CreaturesRepository,
  decideAdd,
  playerNotOnboarded,
} from '../creatures/index.js';
import { EconomyService } from '../economy/index.js';
import { LeagueRepository } from '../league/index.js';

type Db = PrismaService | Prisma.TransactionClient;

export interface SeasonView {
  index: number;
  startsAt: Date;
  endsAt: Date;
  legendary: { speciesId: string; points: number; target: number; done: boolean; claimed: boolean };
  lastSeason: {
    index: number;
    rating: number;
    division: 'bronze' | 'silver' | 'gold' | 'platinum' | 'master';
    foulees: number;
    claimed: boolean;
  } | null;
}

const rewardKey = (season: number) => `season:${season}:reward`;

/**
 * Saisons de 8 semaines (ADR 0020) : remise à plat douce du classement,
 * récompense de la saison passée, et quête du légendaire de la saison. Tout se
 * calcule à la lecture ; module d'agrégation, sans couches propres.
 */
@Injectable()
export class SeasonsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly creatures: CreaturesRepository,
    private readonly league: LeagueRepository,
    private readonly economy: EconomyService,
  ) {}

  /**
   * Distance courue et combats gagnés (duels, assauts) depuis `since`. Les sorties
   * s'arrêtent à `until` : une sortie datée dans le futur par le client ne compte pas.
   */
  private async stats(playerId: string, since: Date, until: Date, db: Db) {
    const [runs, duels, assaults] = await Promise.all([
      db.activity.aggregate({
        where: { ownerId: playerId, status: 'accepted', startedAt: { gte: since, lt: until } },
        _sum: { distanceM: true },
      }),
      // Classés seulement : les duels hors quota et les défis amicaux sont illimités.
      db.duel.count({
        where: { attackerId: playerId, ranked: true, result: 'won', resolvedAt: { gte: since } },
      }),
      db.assault.count({
        where: { attackerId: playerId, result: 'won', resolvedAt: { gte: since } },
      }),
    ]);
    return { distanceM: runs._sum.distanceM ?? 0, wins: duels + assaults };
  }

  private async view(playerId: string, now: Date, db: Db = this.prisma): Promise<SeasonView> {
    const index = seasonIndex(now.getTime());
    const start = new Date(seasonStartMs(index));
    // La lecture du profil applique la remise à plat de début de saison, si elle est due.
    const profile = await this.league.ensureProfile(playerId, db, now);
    const [stats, claim] = await Promise.all([
      this.stats(playerId, start, new Date(seasonEndMs(index)), db),
      db.legendaryClaim.findUnique({ where: { playerId_season: { playerId, season: index } } }),
    ]);
    const points = legendaryQuestPoints(stats);

    let lastSeason: SeasonView['lastSeason'] = null;
    if (profile.lastSeason !== null && profile.lastSeasonRating !== null) {
      const reward = seasonReward(profile.lastSeasonRating);
      lastSeason = {
        index: profile.lastSeason,
        rating: profile.lastSeasonRating,
        division: reward.division.id,
        foulees: reward.foulees,
        claimed: await this.economy.hasEntry(playerId, rewardKey(profile.lastSeason)),
      };
    }
    return {
      index,
      startsAt: start,
      endsAt: new Date(seasonEndMs(index)),
      legendary: {
        speciesId: seasonLegendary(index).id,
        points,
        target: RULES.season.legendary.target,
        done: legendaryQuestDone(points),
        claimed: claim !== null,
      },
      lastSeason,
    };
  }

  async get(playerId: string, now = new Date()): Promise<SeasonView> {
    if (!(await this.creatures.playerExists(playerId))) throw playerNotOnboarded();
    return this.view(playerId, now);
  }

  /** Donne le légendaire de la saison, une fois, dans l'équipe s'il reste une place. */
  claimLegendary(playerId: string, now = new Date()): Promise<CreatureRecord> {
    return this.creatures.transaction(async (tx) => {
      if (!(await this.creatures.lockPlayer(tx, playerId))) throw playerNotOnboarded();
      const season = await this.view(playerId, now, tx);
      if (season.legendary.claimed) {
        throw AppError.conflict(
          SeasonErrorCode.LegendaryAlreadyClaimed,
          'Vous avez déjà reçu le légendaire de cette saison.',
        );
      }
      if (!season.legendary.done) {
        throw AppError.conflict(
          SeasonErrorCode.LegendaryNotReady,
          'La quête du légendaire n’est pas terminée.',
        );
      }
      const counts = await this.creatures.counts(playerId, tx);
      const location = decideAdd('team', counts).ok ? 'team' : 'reserve';
      assertTeamDecision(decideAdd(location, counts));
      const creature = await this.creatures.create(tx, playerId, {
        speciesId: season.legendary.speciesId,
        location,
        isActive: false,
      });
      await tx.legendaryClaim.create({
        data: { playerId, season: season.index, creatureId: creature.id },
      });
      return creature;
    });
  }

  /** Crédite la récompense de la saison de ligue précédente, une seule fois. */
  claimReward(playerId: string, now = new Date()): Promise<SeasonView> {
    return this.creatures.transaction(async (tx) => {
      if (!(await this.creatures.lockPlayer(tx, playerId))) throw playerNotOnboarded();
      const season = await this.view(playerId, now, tx);
      if (!season.lastSeason) {
        throw AppError.conflict(
          SeasonErrorCode.NoReward,
          'Aucune saison terminée à récompenser pour l’instant.',
        );
      }
      await this.economy.creditFoulees(
        tx,
        playerId,
        season.lastSeason.foulees,
        'season',
        rewardKey(season.lastSeason.index),
      );
      return { ...season, lastSeason: { ...season.lastSeason, claimed: true } };
    });
  }
}
