import { Injectable } from '@nestjs/common';
import {
  BattleErrorCode,
  type BattleResultDto,
  LeagueErrorCode,
  type StartDuelRequest,
  type UpdateLeagueDefenseRequest,
} from '@runmon/contracts';
import { eloDelta, leagueBattleCreature, RULES } from '@runmon/game-core';
import { AppError } from '../../../common/errors/app-error.js';
import type { Prisma } from '../../../generated/prisma/client.js';
import { type BattleRecord, BattlesService, battleRewardKey } from '../../battles/index.js';
import {
  type CreatureRecord,
  CreaturesRepository,
  playerNotOnboarded,
  toCreatureState,
} from '../../creatures/index.js';
import { CrewRaidWatcher, CrewsRepository } from '../../crews/index.js';
import { EconomyService, utcDayStart } from '../../economy/index.js';
import { notices, NotificationsService } from '../../notifications/index.js';
import { revengeDeadline } from '../domain/revenge.js';
import {
  type DuelRecord,
  LeagueRepository,
  revengeFacts,
} from '../infrastructure/league.repository.js';

const L = RULES.league;

const invalidTeam = () =>
  AppError.conflict(
    LeagueErrorCode.InvalidTeam,
    'Choisissez une à trois de vos créatures, sans doublon.',
  );

export interface LeagueProfileView {
  rating: number;
  wins: number;
  losses: number;
  rankedLeft: number;
  defenseCreatureIds: string[];
  aiProfile: 'aggressive' | 'attrition' | 'counter';
}

/**
 * Ligue de duels asynchrones (ADR 0014) : on affronte l'équipe de défense d'un
 * autre joueur, jouée par l'IA, toutes créatures ramenées au même niveau.
 */
@Injectable()
export class LeagueService {
  constructor(
    private readonly league: LeagueRepository,
    private readonly creatures: CreaturesRepository,
    private readonly battles: BattlesService,
    private readonly economy: EconomyService,
    private readonly crews: CrewsRepository,
    private readonly raids: CrewRaidWatcher,
    private readonly notifications: NotificationsService,
  ) {}

  async profile(playerId: string, now = new Date()): Promise<LeagueProfileView> {
    if (!(await this.creatures.playerExists(playerId))) throw playerNotOnboarded();
    const [profile, attacks] = await Promise.all([
      this.league.ensureProfile(playerId),
      this.league.countAttacksSince(playerId, utcDayStart(now)),
    ]);
    return {
      rating: profile.rating,
      wins: profile.wins,
      losses: profile.losses,
      rankedLeft: Math.max(0, L.rankedPerDay - attacks),
      defenseCreatureIds: profile.defenseCreatureIds,
      aiProfile: profile.aiProfile,
    };
  }

  async updateDefense(
    playerId: string,
    request: UpdateLeagueDefenseRequest,
    now = new Date(),
  ): Promise<LeagueProfileView> {
    await this.creatures.transaction(async (tx) => {
      if (!(await this.creatures.lockPlayer(tx, playerId))) throw playerNotOnboarded();
      await this.ownedTeam(tx, playerId, request.creatureIds);
      await this.league.updateDefense(tx, playerId, {
        defenseCreatureIds: request.creatureIds,
        aiProfile: request.aiProfile,
      });
    });
    return this.profile(playerId, now);
  }

  /** Les créatures demandées, dans l'ordre, si elles sont toutes au joueur et distinctes. */
  private async ownedTeam(
    tx: Prisma.TransactionClient,
    playerId: string,
    creatureIds: readonly string[],
  ): Promise<CreatureRecord[]> {
    if (new Set(creatureIds).size !== creatureIds.length) throw invalidTeam();
    const team: CreatureRecord[] = [];
    for (const id of creatureIds) {
      const creature = await this.creatures.findOwned(playerId, id, tx);
      if (!creature) throw invalidTeam();
      team.push(creature);
    }
    return team;
  }

  /** Équipe de défense : celle choisie si elle existe encore, sinon le début de l'équipe. */
  private async defenseTeam(
    tx: Prisma.TransactionClient,
    defenderId: string,
    chosenIds: readonly string[],
  ): Promise<CreatureRecord[]> {
    const chosen: CreatureRecord[] = [];
    for (const id of chosenIds) {
      const creature = await this.creatures.findOwned(defenderId, id, tx);
      if (creature) chosen.push(creature);
    }
    if (chosen.length > 0) return chosen;
    return (await this.creatures.listOwned(defenderId, 'team', tx)).slice(0, L.teamSize);
  }

  /** Lance un duel, ou renvoie celui qui est déjà en cours. */
  startDuel(attackerId: string, request: StartDuelRequest, now = new Date()): Promise<DuelRecord> {
    return this.creatures.transaction(async (tx) => {
      if (!(await this.creatures.lockPlayer(tx, attackerId))) throw playerNotOnboarded();
      const open = await this.league.findOpenDuel(attackerId, tx);
      if (open) return open;

      const attackers = request.creatureIds
        ? await this.ownedTeam(tx, attackerId, request.creatureIds)
        : (await this.creatures.listOwned(attackerId, 'team', tx)).slice(0, L.teamSize);
      if (attackers.length === 0) {
        throw AppError.conflict(
          BattleErrorCode.NoActiveCreature,
          'Il faut au moins une créature dans l’équipe pour se battre.',
        );
      }

      const today = utcDayStart(now);
      const me = await this.league.ensureProfile(attackerId, tx);
      // Défi amical : un membre de son équipe, désigné. Sinon, un adversaire de ligue.
      const challenged = request.opponentId;
      if (challenged) {
        const crewmates = await this.crews.crewmateIds(attackerId, tx);
        if (challenged === attackerId || !crewmates.includes(challenged)) {
          throw AppError.conflict(
            LeagueErrorCode.InvalidOpponent,
            'Vous ne pouvez défier qu’un autre membre de votre équipe.',
          );
        }
      }
      const revenge = request.revengeOf
        ? await this.revengeTarget(tx, attackerId, request.revengeOf, now)
        : null;
      const opponent = revenge
        ? { playerId: revenge.attackerId }
        : challenged
          ? { playerId: challenged }
          : await this.league.pickOpponent(tx, attackerId, me.rating, today);
      if (!opponent) {
        throw AppError.conflict(
          LeagueErrorCode.NoOpponent,
          'Aucun adversaire pour l’instant : revenez un peu plus tard.',
        );
      }
      const opponentProfile = await this.league.ensureProfile(opponent.playerId, tx);
      const defenders = await this.defenseTeam(
        tx,
        opponent.playerId,
        opponentProfile.defenseCreatureIds,
      );
      if (defenders.length === 0) {
        throw AppError.conflict(LeagueErrorCode.NoOpponent, 'Aucun adversaire pour l’instant.');
      }

      const attacks = await this.league.countAttacksSince(attackerId, today, tx);
      const duel = await this.league.createDuel(tx, {
        attackerId,
        defenderId: opponent.playerId,
        // Un défi amical ne compte ni pour le classement ni pour les récompenses. Une revanche
        // est toujours classée, hors quota du jour.
        ranked: revenge !== null || (!challenged && attacks < L.rankedPerDay),
        attackerRating: me.rating,
        defenderRating: opponentProfile.rating,
        revengeOfId: revenge?.id ?? null,
      });
      const fighter = (creature: CreatureRecord) =>
        leagueBattleCreature(creature.id, toCreatureState(creature));
      await this.battles.create(
        tx,
        attackerId,
        {
          mode: 'duel',
          duelId: duel.id,
          opponentProfile: opponentProfile.aiProfile,
          clearSky: false,
          teams: {
            a: { creatures: attackers.map(fighter) },
            b: { creatures: defenders.map(fighter) },
          },
        },
        now,
      );
      const created = await this.league.findDuelById(tx, duel.id);
      if (!created) throw new Error('Duel créé introuvable');
      return created;
    });
  }

  /**
   * Le duel perdu en défense dont `playerId` veut se venger (ADR 0024). Le
   * verrou du joueur est tenu : deux revanches simultanées sont impossibles, et
   * l'index unique `revenge_of_id` le garantit de toute façon.
   */
  private async revengeTarget(
    tx: Prisma.TransactionClient,
    playerId: string,
    duelId: string,
    now: Date,
  ): Promise<DuelRecord> {
    const duel = await this.league.findDuelById(tx, duelId);
    // Le duel d'un autre répond comme un duel inconnu.
    if (duel?.defenderId !== playerId) {
      throw AppError.notFound(LeagueErrorCode.DuelNotFound, 'Duel introuvable.');
    }
    if (!revengeDeadline(revengeFacts(duel), playerId, now)) {
      throw AppError.conflict(
        LeagueErrorCode.RevengeUnavailable,
        'Pas de revanche possible sur ce duel.',
      );
    }
    return duel;
  }

  /**
   * Suite d'un combat de duel terminé, dans la transaction de l'attaquant : issue,
   * classements et récompenses. Un abandon compte comme une défaite.
   */
  async onDuelBattleFinished(
    tx: Prisma.TransactionClient,
    record: BattleRecord,
    result: BattleResultDto,
    now: Date,
  ): Promise<void> {
    if (!record.duelId) return;
    const duel = await this.league.findDuelById(tx, record.duelId);
    if (!duel) return;
    const won = result === 'won';
    const delta = duel.ranked ? eloDelta(duel.attackerRating, duel.defenderRating, won) : 0;
    if (!(await this.league.resolveDuel(tx, duel.id, won ? 'won' : 'lost', delta, now))) return;
    await this.notifyDefender(tx, duel, record.id, won, delta, now);
    if (!duel.ranked) return;
    // Un duel classé gagné entame le boss d'équipe de l'attaquant.
    if (won) await this.raids.afterContribution(tx, duel.attackerId, { wins: 1, at: now }, now);

    // Toujours dans l'ordre des identifiants : deux duels croisés ne s'interbloquent pas.
    const updates = [
      { playerId: duel.attackerId, delta, won },
      { playerId: duel.defenderId, delta: -delta, won: !won },
    ].sort((a, b) => a.playerId.localeCompare(b.playerId));
    for (const update of updates) {
      await this.league.applyResult(tx, update.playerId, update.delta, update.won);
    }

    const reward = won ? L.win : L.loss;
    await this.economy.creditFoulees(
      tx,
      duel.attackerId,
      reward.foulees,
      'duel',
      battleRewardKey('duel', duel.id, 'foulees'),
    );
    await this.economy.grantHomeXp(
      tx,
      duel.attackerId,
      reward.xp,
      'duel',
      battleRewardKey('duel', duel.id, 'xp'),
      now,
    );
    if (!won) {
      await this.economy.creditFoulees(
        tx,
        duel.defenderId,
        L.defenseWinFoulees,
        'duel-defense',
        battleRewardKey('duel', duel.id, 'defense'),
      );
    }
  }

  /**
   * Prévient le défenseur. Défi amical : toujours (il vient d'un membre de son
   * équipe). Duel classé : oui. Duel hors quota : non, il ne change rien pour lui.
   */
  private async notifyDefender(
    tx: Prisma.TransactionClient,
    duel: DuelRecord,
    battleId: string,
    attackerWon: boolean,
    delta: number,
    now: Date,
  ): Promise<void> {
    const attackerName = duel.attacker.displayName;
    if (duel.ranked) {
      await this.notifications.notify(
        tx,
        duel.defenderId,
        notices.duelDefense({
          duelId: duel.id,
          battleId,
          attackerName,
          held: !attackerWon,
          ratingDelta: -delta,
          revengeHours: duel.revengeOfId === null ? L.revengeWindowH : null,
        }),
        now,
      );
      return;
    }
    if (await this.isFriendlyChallenge(tx, duel)) {
      await this.notifications.notify(
        tx,
        duel.defenderId,
        notices.friendlyChallenge({
          duelId: duel.id,
          battleId,
          challengerName: attackerName,
          held: !attackerWon,
        }),
        now,
      );
    }
  }

  /** Un duel hors classement entre membres d'une même équipe est un défi amical. */
  private async isFriendlyChallenge(
    tx: Prisma.TransactionClient,
    duel: DuelRecord,
  ): Promise<boolean> {
    return (await this.crews.crewmateIds(duel.attackerId, tx)).includes(duel.defenderId);
  }

  listDuels(playerId: string): Promise<DuelRecord[]> {
    return this.league.listDuels(playerId);
  }
}
