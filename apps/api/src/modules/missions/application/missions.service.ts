import { Injectable } from '@nestjs/common';
import { MissionErrorCode } from '@runmon/contracts';
import {
  dailyMissions,
  type DayStats,
  findMission,
  type MissionDefinition,
  type MissionDrawOptions,
  missionProgress,
  rerollMission,
  RULES,
  utcDayIndex,
  weekIndex,
  type WeeklyMissionDefinition,
  weeklyMissions,
  weeklyProgress,
} from '@runmon/game-core';
import { AppError } from '../../../common/errors/app-error.js';
import type { Prisma } from '../../../generated/prisma/client.js';
import { CreaturesRepository, playerNotOnboarded } from '../../creatures/index.js';
import { EconomyService } from '../../economy/index.js';
import { MissionsRepository } from '../infrastructure/missions.repository.js';

const DAY_MS = 24 * 3600 * 1000;
const WEEK_MS = 7 * DAY_MS;
/** Le 5 janvier 1970 était un lundi : origine des semaines (voir `weekIndex`). */
const MONDAY_EPOCH_MS = 4 * DAY_MS;
const M = RULES.missions;
const W = M.weekly;

const weeklyKey = (week: number, slot: number | 'chest') => `weekly:${week}:${slot}`;

export interface WeeklyView {
  weekStart: Date;
  items: {
    slot: number;
    definition: WeeklyMissionDefinition;
    progress: number;
    completed: boolean;
    claimed: boolean;
  }[];
  chest: { needed: number; completed: number; ready: boolean; claimed: boolean; foulees: number };
}

const notFound = () => AppError.notFound(MissionErrorCode.NotFound, 'Mission introuvable.');

/** Une mission stockée, sa définition et son avancement du jour. */
export interface MissionView {
  day: Date;
  slot: number;
  definition: MissionDefinition;
  progress: number;
  completed: boolean;
  claimed: boolean;
  rerolled: boolean;
}

export function dayOf(index: number): Date {
  return new Date(index * DAY_MS);
}

/** `AAAA-MM-JJ` → jour UTC ; `null` si la date n'existe pas. */
export function parseDay(day: string): Date | null {
  const parsed = new Date(`${day}T00:00:00.000Z`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * Missions quotidiennes (ADR 0014) : trois par jour UTC, dont une seule demande
 * de sortir. L'avancement se calcule à la lecture, à partir du jour du joueur.
 */
@Injectable()
export class MissionsService {
  constructor(
    private readonly missions: MissionsRepository,
    private readonly creatures: CreaturesRepository,
    private readonly economy: EconomyService,
  ) {}

  /**
   * Les missions de pas ne se tirent que si les pas étaient activés au début du jour
   * (ADR 0028) : une activation en cours de journée ne change pas le tirage.
   */
  private async drawOptions(
    playerId: string,
    day: Date,
    db: Prisma.TransactionClient,
  ): Promise<MissionDrawOptions> {
    const [enabledAt, typicalRunM] = await Promise.all([
      this.missions.stepsEnabledAt(playerId, db),
      this.missions.typicalRunM(playerId, day, db),
    ]);
    return {
      stepsEnabled: enabledAt !== null && enabledAt.getTime() <= day.getTime(),
      typicalRunM,
    };
  }

  /** Jours dont les missions sont encore réclamables, du plus récent au plus ancien. */
  private openDays(now: Date): Date[] {
    const today = utcDayIndex(now.getTime());
    return Array.from({ length: M.keepDays }, (_, back) => dayOf(today - back));
  }

  private view(
    row: { day: Date; slot: number; missionId: string; rerolled: boolean; claimedAt: Date | null },
    stats: DayStats,
  ): MissionView | null {
    const definition = findMission(row.missionId);
    // Mission retirée du catalogue depuis : elle n'est plus proposée.
    if (!definition) return null;
    const progress = missionProgress(definition, stats);
    return {
      day: row.day,
      slot: row.slot,
      definition,
      progress,
      completed: progress >= definition.target,
      claimed: row.claimedAt !== null,
      rerolled: row.rerolled,
    };
  }

  private async views(playerId: string, days: readonly Date[], db?: Prisma.TransactionClient) {
    const rows = await this.missions.listDays(playerId, days, db);
    const stats = new Map<number, DayStats>();
    for (const day of days) {
      stats.set(day.getTime(), await this.missions.dayStats(playerId, day, db));
    }
    const views: MissionView[] = [];
    for (const row of rows) {
      const dayStats = stats.get(row.day.getTime());
      const view = dayStats ? this.view(row, dayStats) : null;
      if (view) views.push(view);
    }
    return views;
  }

  /** Missions du jour, puis celles de la veille terminées et pas encore réclamées. */
  async list(playerId: string, now = new Date()) {
    const days = this.openDays(now);
    const today = days[0];
    if (!today) throw new Error('Aucun jour ouvert');
    const views = await this.creatures.transaction(async (tx) => {
      if (!(await this.creatures.lockPlayer(tx, playerId))) throw playerNotOnboarded();
      const draw = await this.drawOptions(playerId, today, tx);
      await this.missions.ensureDay(
        tx,
        playerId,
        today,
        dailyMissions(playerId, utcDayIndex(now.getTime()), draw).map((mission) => mission.id),
      );
      return this.views(playerId, days, tx);
    });
    const todays = views.filter((view) => view.day.getTime() === today.getTime());
    const earlier = views.filter(
      (view) => view.day.getTime() !== today.getTime() && view.completed && !view.claimed,
    );
    const used = todays.filter((view) => view.rerolled).length;
    return {
      items: [...todays, ...earlier],
      rerollsLeft: Math.max(0, M.rerollsPerDay - used),
      weekly: await this.weekly(playerId, now),
    };
  }

  /**
   * Missions de la semaine (ADR 0021). Rien n'est stocké : les missions se
   * déduisent du joueur et de la semaine, l'avancement de ce qu'il a fait, et
   * « réclamé » de la présence d'un mouvement dans le registre.
   */
  async weekly(playerId: string, now: Date, db?: Prisma.TransactionClient): Promise<WeeklyView> {
    const week = weekIndex(now.getTime());
    const weekStart = new Date(MONDAY_EPOCH_MS + week * WEEK_MS);
    const weekEnd = new Date(weekStart.getTime() + WEEK_MS);
    const [stats, typicalWeekM] = await Promise.all([
      this.missions.weekStats(playerId, weekStart, weekEnd, db),
      // Historique d'avant la semaine : les missions ne changent pas en cours de semaine.
      this.missions.typicalWeekM(playerId, weekStart, db),
    ]);
    const items = [];
    for (const [slot, definition] of weeklyMissions(playerId, week, { typicalWeekM }).entries()) {
      const progress = weeklyProgress(definition, stats);
      items.push({
        slot,
        definition,
        progress,
        completed: progress >= definition.target,
        claimed: await this.economy.hasEntry(playerId, weeklyKey(week, slot)),
      });
    }
    const completed = items.filter((item) => item.completed).length;
    return {
      weekStart,
      items,
      chest: {
        needed: W.chestNeeds,
        completed,
        ready: completed >= W.chestNeeds,
        claimed: await this.economy.hasEntry(playerId, weeklyKey(week, 'chest')),
        foulees: W.chestFoulees,
      },
    };
  }

  /** Réclame une mission de la semaine terminée, une seule fois (clé du registre). */
  claimWeekly(playerId: string, slot: number, now = new Date()): Promise<WeeklyView> {
    const week = weekIndex(now.getTime());
    return this.creatures.transaction(async (tx) => {
      if (!(await this.creatures.lockPlayer(tx, playerId))) throw notFound();
      const view = await this.weekly(playerId, now, tx);
      const item = view.items.find((candidate) => candidate.slot === slot);
      if (!item) throw notFound();
      if (item.claimed) {
        throw AppError.conflict(MissionErrorCode.AlreadyClaimed, 'Récompense déjà réclamée.');
      }
      if (!item.completed) {
        throw AppError.conflict(
          MissionErrorCode.NotCompleted,
          'Cette mission n’est pas encore terminée.',
        );
      }
      await this.economy.creditFoulees(
        tx,
        playerId,
        item.definition.foulees,
        'weekly-mission',
        weeklyKey(week, slot),
      );
      return {
        ...view,
        items: view.items.map((other) =>
          other.slot === slot ? { ...other, claimed: true } : other,
        ),
      };
    });
  }

  /** Ouvre le coffre de la semaine, à partir de 3 missions terminées. */
  claimChest(playerId: string, now = new Date()): Promise<WeeklyView> {
    const week = weekIndex(now.getTime());
    return this.creatures.transaction(async (tx) => {
      if (!(await this.creatures.lockPlayer(tx, playerId))) throw notFound();
      const view = await this.weekly(playerId, now, tx);
      if (view.chest.claimed) {
        throw AppError.conflict(MissionErrorCode.AlreadyClaimed, 'Coffre déjà ouvert.');
      }
      if (!view.chest.ready) {
        throw AppError.conflict(
          MissionErrorCode.NotCompleted,
          `Terminez ${W.chestNeeds} missions de la semaine pour ouvrir le coffre.`,
        );
      }
      await this.economy.creditFoulees(
        tx,
        playerId,
        W.chestFoulees,
        'weekly-chest',
        weeklyKey(week, 'chest'),
      );
      return { ...view, chest: { ...view.chest, claimed: true } };
    });
  }

  /** Réclame la récompense d'une mission terminée, une seule fois. */
  claim(playerId: string, dayText: string, slot: number, now = new Date()) {
    const day = parseDay(dayText);
    const open = this.openDays(now);
    if (!day || !open.some((candidate) => candidate.getTime() === day.getTime())) throw notFound();
    return this.creatures.transaction(async (tx) => {
      if (!(await this.creatures.lockPlayer(tx, playerId))) throw notFound();
      const view = (await this.views(playerId, [day], tx)).find((item) => item.slot === slot);
      if (!view) throw notFound();
      if (view.claimed) {
        throw AppError.conflict(MissionErrorCode.AlreadyClaimed, 'Récompense déjà réclamée.');
      }
      if (!view.completed) {
        throw AppError.conflict(
          MissionErrorCode.NotCompleted,
          'Cette mission n’est pas encore terminée.',
        );
      }
      if (!(await this.missions.claim(tx, playerId, day, slot, now))) {
        throw AppError.conflict(MissionErrorCode.AlreadyClaimed, 'Récompense déjà réclamée.');
      }
      const key = `mission:${dayText}:${slot}`;
      const { reward } = view.definition;
      const foulees = await this.economy.creditFoulees(
        tx,
        playerId,
        reward.foulees,
        'mission',
        `${key}:foulees`,
      );
      const xp = await this.economy.grantHomeXp(
        tx,
        playerId,
        reward.xp,
        'mission',
        `${key}:xp`,
        now,
      );
      return { mission: { ...view, claimed: true }, granted: { foulees, xp } };
    });
  }

  /** Remplace une mission du jour par une mission jouable partout (une fois par jour). */
  reroll(playerId: string, dayText: string, slot: number, now = new Date()): Promise<MissionView> {
    const day = parseDay(dayText);
    const today = this.openDays(now)[0];
    if (!day || !today) throw notFound();
    return this.creatures.transaction(async (tx) => {
      if (!(await this.creatures.lockPlayer(tx, playerId))) throw notFound();
      const todays = await this.views(playerId, [day], tx);
      const view = todays.find((item) => item.slot === slot);
      if (!view) throw notFound();
      const cannot = (message: string) => AppError.conflict(MissionErrorCode.CannotReroll, message);
      if (day.getTime() !== today.getTime()) {
        throw cannot('Seule une mission du jour peut être remplacée.');
      }
      if (view.claimed) throw cannot('Cette mission est déjà réclamée.');
      if (todays.filter((item) => item.rerolled).length >= M.rerollsPerDay) {
        throw cannot('Vous avez déjà remplacé une mission aujourd’hui.');
      }
      const next = rerollMission(
        playerId,
        utcDayIndex(day.getTime()),
        slot,
        todays.map((item) => item.definition.id),
        await this.drawOptions(playerId, day, tx),
      );
      if (!next) throw cannot('Aucune autre mission disponible.');
      await this.missions.replace(tx, playerId, day, slot, next.id);
      const replaced = (await this.views(playerId, [day], tx)).find((item) => item.slot === slot);
      if (!replaced) throw notFound();
      return replaced;
    });
  }
}
