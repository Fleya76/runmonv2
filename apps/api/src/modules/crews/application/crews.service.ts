import { Injectable } from '@nestjs/common';
import { type CreateCrewRequest, CrewErrorCode } from '@runmon/contracts';
import {
  type ElementType,
  raidBossType,
  raidHp,
  raidPoints,
  RULES,
  weekIndex,
} from '@runmon/game-core';
import { AppError } from '../../../common/errors/app-error.js';
import { CreaturesRepository, playerNotOnboarded } from '../../creatures/index.js';
import { EconomyService } from '../../economy/index.js';
import {
  CrewNameTakenError,
  type CrewRecord,
  CrewsRepository,
} from '../infrastructure/crews.repository.js';

const C = RULES.crew;
const WEEK_MS = 7 * 24 * 3600 * 1000;
/** Le 5 janvier 1970 était un lundi : origine des semaines (voir `weekIndex`). */
const MONDAY_EPOCH_MS = 4 * 24 * 3600 * 1000;

const notMember = () =>
  AppError.conflict(CrewErrorCode.NotMember, 'Vous n’êtes dans aucune équipe.');
const alreadyMember = () =>
  AppError.conflict(
    CrewErrorCode.AlreadyMember,
    'Vous êtes déjà dans une équipe : quittez-la d’abord.',
  );

export interface RaidView {
  weekStart: Date;
  bossType: ElementType;
  hp: number;
  damage: number;
  done: boolean;
  claimed: boolean;
}

export interface CrewView {
  crew: CrewRecord;
  /** Dégâts au boss de la semaine, par joueur. */
  points: Map<string, number>;
  raid: RaidView;
}

function raidKey(week: number): string {
  return `raid:${week}`;
}

/**
 * Équipes de joueurs (ADR 0019) : un boss par semaine que tous entament, en
 * courant ou en combattant, et une carte sans siège entre alliés.
 */
@Injectable()
export class CrewsService {
  constructor(
    private readonly crews: CrewsRepository,
    private readonly creatures: CreaturesRepository,
    private readonly economy: EconomyService,
  ) {}

  list(search: string | undefined) {
    return this.crews.list(search);
  }

  /** L'équipe, les points de chacun et l'état du boss de la semaine, pour `viewerId`. */
  private async view(crew: CrewRecord, viewerId: string, now: Date): Promise<CrewView> {
    const week = weekIndex(now.getTime());
    const weekStart = new Date(MONDAY_EPOCH_MS + week * WEEK_MS);
    const weeks = await this.crews.weekOf(
      crew.members.map((member) => member.playerId),
      weekStart,
    );
    const points = new Map([...weeks].map(([playerId, stats]) => [playerId, raidPoints(stats)]));
    const hp = raidHp(crew.members.length);
    const damage = Math.min(
      hp,
      [...points.values()].reduce((sum, value) => sum + value, 0),
    );
    return {
      crew,
      points,
      raid: {
        weekStart,
        bossType: raidBossType(week),
        hp,
        damage,
        done: damage >= hp,
        claimed: await this.economy.hasEntry(viewerId, raidKey(week)),
      },
    };
  }

  async mine(playerId: string, now = new Date()): Promise<CrewView | null> {
    const crew = await this.crews.findByMember(playerId);
    return crew ? this.view(crew, playerId, now) : null;
  }

  async create(ownerId: string, request: CreateCrewRequest, now = new Date()): Promise<CrewView> {
    let crewId: string;
    try {
      crewId = await this.creatures.transaction(async (tx) => {
        if (!(await this.creatures.lockPlayer(tx, ownerId))) throw playerNotOnboarded();
        if (await this.crews.membership(ownerId, tx)) throw alreadyMember();
        return this.crews.create(tx, ownerId, { name: request.name, tag: request.tag });
      });
    } catch (error) {
      if (error instanceof CrewNameTakenError) {
        throw AppError.conflict(CrewErrorCode.NameTaken, 'Ce nom d’équipe est déjà pris.');
      }
      throw error;
    }
    return this.loaded(crewId, ownerId, now);
  }

  async join(playerId: string, crewId: string, now = new Date()): Promise<CrewView> {
    await this.creatures.transaction(async (tx) => {
      if (!(await this.creatures.lockPlayer(tx, playerId))) throw playerNotOnboarded();
      if (await this.crews.membership(playerId, tx)) throw alreadyMember();
      // Verrou d'équipe : deux joueurs ne prennent pas la dernière place en même temps.
      await this.crews.lockCrew(tx, crewId);
      const crew = await this.crews.findById(crewId, tx);
      if (!crew) throw AppError.notFound(CrewErrorCode.NotFound, 'Équipe introuvable.');
      if (crew.members.length >= C.maxMembers) {
        throw AppError.conflict(CrewErrorCode.Full, 'Cette équipe est complète.');
      }
      await this.crews.addMember(tx, crewId, playerId);
    });
    return this.loaded(crewId, playerId, now);
  }

  /** Quitte l'équipe ; le plus ancien membre restant en devient responsable. */
  async leave(playerId: string): Promise<void> {
    await this.creatures.transaction(async (tx) => {
      if (!(await this.creatures.lockPlayer(tx, playerId))) throw notMember();
      const membership = await this.crews.membership(playerId, tx);
      if (!membership) throw notMember();
      await this.crews.lockCrew(tx, membership.crewId);
      await this.crews.removeMember(tx, playerId);
      const crew = await this.crews.findById(membership.crewId, tx);
      const heir = crew?.members[0];
      if (!crew || !heir) {
        await this.crews.deleteCrew(tx, membership.crewId);
      } else if (!crew.members.some((member) => member.role === 'owner')) {
        await this.crews.promote(tx, crew.id, heir.playerId);
      }
    });
  }

  /** Récompense du boss de la semaine, une fois par joueur (clé du registre). */
  async claimRaid(playerId: string, now = new Date()): Promise<RaidView> {
    const week = weekIndex(now.getTime());
    return this.creatures.transaction(async (tx) => {
      if (!(await this.creatures.lockPlayer(tx, playerId))) throw notMember();
      const crew = await this.crews.findByMember(playerId, tx);
      if (!crew) throw notMember();
      const { raid } = await this.view(crew, playerId, now);
      if (!raid.done) {
        throw AppError.conflict(
          CrewErrorCode.RaidNotDone,
          'Le boss de la semaine n’est pas encore vaincu.',
        );
      }
      const credited = await this.economy.creditFoulees(
        tx,
        playerId,
        C.raid.reward.foulees,
        'raid',
        raidKey(week),
      );
      // Les Essences suivent les Foulées : accordées une seule fois, avec elles.
      if (credited > 0) {
        await this.creatures.addEssences(tx, playerId, { [raid.bossType]: C.raid.reward.essences });
      }
      return { ...raid, claimed: true };
    });
  }

  private async loaded(crewId: string, viewerId: string, now: Date): Promise<CrewView> {
    const crew = await this.crews.findById(crewId);
    if (!crew) throw AppError.notFound(CrewErrorCode.NotFound, 'Équipe introuvable.');
    return this.view(crew, viewerId, now);
  }
}
