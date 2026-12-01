import { Injectable } from '@nestjs/common';
import {
  creatureGainSchema,
  type CreatureGainDto,
  type EssencesDto,
  essencesSchema,
  type TerritoryOutcome,
  territoryOutcomeSchema,
} from '@runmon/contracts';
import { z } from 'zod';
import { PrismaService } from '../../../common/database/prisma.service.js';
import {
  type Activity,
  type ActivityKind,
  type ActivitySource,
  type ActivityStatus,
  type Drop,
  type DropStatus,
  Prisma,
} from '../../../generated/prisma/client.js';
import type { ActivityHistory } from '../domain/activity-outcome.js';

/** Un drop, avec l'identifiant du combat engagé contre la créature s'il y en a un. */
export type DropRecord = Drop & { battle: { id: string } | null };
export type ActivityRecord = Activity & { drops: DropRecord[] };

const dropInclude = { battle: { select: { id: true } } } satisfies Prisma.DropInclude;
const activityInclude = {
  drops: { include: dropInclude, orderBy: { id: 'asc' } },
} satisfies Prisma.ActivityInclude;

/** Drops encore à traiter : à affronter, ou capturés et à placer. */
export const OPEN_DROP_STATUSES: DropStatus[] = ['pending', 'captured'];

type Db = PrismaService | Prisma.TransactionClient;

export class ActivityAlreadyRecordedError extends Error {}

const DAY_MS = 24 * 3600 * 1000;
const STREAK_WINDOW_MS = 10 * 7 * DAY_MS;
const USUAL_PACE_WINDOW_MS = 28 * DAY_MS;
const USUAL_PACE_MIN_ACTIVITIES = 3;

const storedResultSchema = z.object({ gains: z.array(creatureGainSchema) });

export function storedGains(record: Activity): CreatureGainDto[] {
  const parsed = storedResultSchema.safeParse(record.result);
  return parsed.success ? parsed.data.gains : [];
}

/** Bonus de repos et Essences d'une sortie (absents des sorties en règles v1). */
export interface RunRewards {
  restBonus: { days: number; xp: number };
  essences: EssencesDto;
  foulees: number;
}

const NO_REWARDS: RunRewards = { restBonus: { days: 0, xp: 0 }, essences: {}, foulees: 0 };
const storedRewardsSchema = z.object({
  rewards: z.object({
    restBonus: z.object({ days: z.number().int(), xp: z.number().int() }),
    essences: essencesSchema,
    // Absent des sorties en règles v2.
    foulees: z.number().int().default(0),
  }),
});

export function storedRewards(record: Activity): RunRewards {
  const parsed = storedRewardsSchema.safeParse(record.result);
  return parsed.success ? parsed.data.rewards : NO_REWARDS;
}

function rewardsJson(rewards: RunRewards) {
  return {
    restBonus: { ...rewards.restBonus },
    essences: { ...rewards.essences },
    foulees: rewards.foulees,
  };
}

export const EMPTY_TERRITORY: TerritoryOutcome = {
  capturedCells: 0,
  refreshedCells: 0,
  takenCells: 0,
  sieges: [],
};

/**
 * Ce que la sortie a changé sur la carte, au moment de son envoi : un renvoi
 * de la même sortie redonne le même résultat. L'état actuel des sièges se lit
 * dans `GET /sieges`.
 */
export function storedTerritory(record: Activity): TerritoryOutcome {
  const parsed = z.object({ territory: territoryOutcomeSchema }).safeParse(record.result);
  return parsed.success ? parsed.data.territory : EMPTY_TERRITORY;
}

export interface NewActivity {
  source: ActivitySource;
  externalId: string;
  kind: ActivityKind;
  status: ActivityStatus;
  statusReason: string | null;
  startedAt: Date;
  endedAt: Date;
  durationS: number;
  rawDistanceM: number;
  distanceM: number;
  elevationGainM: number;
  creditedXp: number;
  categories: string[];
  terrain: string[];
  weather: Prisma.InputJsonObject | null;
  polyline: string;
  seed: number;
  rulesVersion: number;
  gains: CreatureGainDto[];
  rewards: RunRewards;
}

/** Accès aux sorties et aux drops, toujours filtré par propriétaire. */
@Injectable()
export class ActivitiesRepository {
  constructor(private readonly prisma: PrismaService) {}

  findByExternalId(ownerId: string, source: ActivitySource, externalId: string) {
    return this.prisma.activity.findUnique({
      where: { ownerId_source_externalId: { ownerId, source, externalId } },
      include: activityInclude,
    });
  }

  findOwned(ownerId: string, id: string, db: Db = this.prisma) {
    return db.activity.findFirst({ where: { id, ownerId }, include: activityInclude });
  }

  /**
   * Sorties acceptées d'autres joueurs, enregistrées par l'app, qui se recouvrent
   * dans le temps avec `span` : les candidates à une sortie de groupe. Les traces
   * importées sont exclues (un fichier se fabrique).
   */
  overlappingOthers(ownerId: string, span: { startedAt: number; endedAt: number }) {
    return this.prisma.activity.findMany({
      where: {
        ownerId: { not: ownerId },
        status: 'accepted',
        source: 'app',
        startedAt: { lt: new Date(span.endedAt) },
        endedAt: { gt: new Date(span.startedAt) },
      },
      select: { id: true, ownerId: true, startedAt: true, endedAt: true, polyline: true },
      orderBy: { id: 'desc' },
      take: 30,
    });
  }

  /** Ajoute le type Sociable à une sortie et met à jour ses récompenses stockées. */
  async markSocial(tx: Prisma.TransactionClient, activity: Activity, rewards: RunRewards) {
    const stored = activity.result;
    const base =
      stored !== null && typeof stored === 'object' && !Array.isArray(stored) ? stored : {};
    await tx.activity.update({
      where: { id: activity.id },
      data: {
        categories: [...activity.categories.filter((type) => type !== 'normal'), 'social'],
        result: { ...base, rewards: rewardsJson(rewards) },
      },
    });
  }

  listOwned(ownerId: string, options: { limit: number; cursor?: string | undefined }) {
    return this.prisma.activity.findMany({
      where: { ownerId, ...(options.cursor ? { id: { lt: options.cursor } } : {}) },
      orderBy: { id: 'desc' },
      take: options.limit,
    });
  }

  /** Historique nécessaire aux règles (plafond, doublons, régularité, allure habituelle). */
  async history(
    tx: Prisma.TransactionClient,
    ownerId: string,
    span: { startedAt: number; endedAt: number; kind: ActivityKind },
  ): Promise<ActivityHistory> {
    const accepted = { ownerId, status: 'accepted' as const };
    const dayStart = new Date(Math.floor(span.startedAt / DAY_MS) * DAY_MS);
    const dayEnd = new Date(dayStart.getTime() + DAY_MS);

    const [sameDay, imported, overlapping, recent, pace, earlier] = await Promise.all([
      tx.activity.aggregate({
        where: { ...accepted, startedAt: { gte: dayStart, lt: dayEnd } },
        _sum: { creditedXp: true },
      }),
      tx.activity.aggregate({
        where: { ...accepted, source: 'gpx', startedAt: { gte: dayStart, lt: dayEnd } },
        _sum: { creditedXp: true },
      }),
      tx.activity.findMany({
        where: {
          ...accepted,
          startedAt: { lt: new Date(span.endedAt) },
          endedAt: { gt: new Date(span.startedAt) },
        },
        select: { startedAt: true, endedAt: true },
      }),
      tx.activity.findMany({
        where: {
          ...accepted,
          startedAt: {
            gte: new Date(span.startedAt - STREAK_WINDOW_MS),
            lt: new Date(span.startedAt),
          },
        },
        select: { startedAt: true },
      }),
      tx.activity.aggregate({
        where: {
          ...accepted,
          kind: span.kind,
          distanceM: { gt: 0 },
          startedAt: {
            gte: new Date(span.startedAt - USUAL_PACE_WINDOW_MS),
            lt: new Date(span.startedAt),
          },
        },
        _sum: { durationS: true, distanceM: true },
        _count: { _all: true },
      }),
      tx.activity.findFirst({ where: accepted, select: { id: true } }),
    ]);

    const paceDistance = pace._sum.distanceM ?? 0;
    return {
      creditedSameDayM: sameDay._sum.creditedXp ?? 0,
      importedSameDayM: imported._sum.creditedXp ?? 0,
      overlapping: overlapping.map((a) => ({
        startedAt: a.startedAt.getTime(),
        endedAt: a.endedAt.getTime(),
      })),
      recentStarts: recent.map((a) => a.startedAt.getTime()),
      firstAcceptedRun: earlier === null,
      usualPaceSPerKm:
        pace._count._all >= USUAL_PACE_MIN_ACTIVITIES && paceDistance > 0
          ? (pace._sum.durationS ?? 0) / (paceDistance / 1000)
          : null,
    };
  }

  async create(
    tx: Prisma.TransactionClient,
    ownerId: string,
    data: NewActivity,
  ): Promise<Activity> {
    const { gains, rewards, weather, seed, ...columns } = data;
    try {
      return await tx.activity.create({
        data: {
          ...columns,
          ownerId,
          weather: weather ?? Prisma.DbNull,
          seed: BigInt(seed),
          result: {
            gains: gains.map((gain) => ({ ...gain, trainingPoints: { ...gain.trainingPoints } })),
            rewards: rewardsJson(rewards),
          },
        },
      });
    } catch (error) {
      // Même sortie envoyée deux fois en parallèle : la seconde lit la première.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ActivityAlreadyRecordedError();
      }
      throw error;
    }
  }

  /** Totaux et départs récents des sorties acceptées (profil du joueur). */
  async playerSummary(ownerId: string, sinceMs: number) {
    const [totals, recent] = await Promise.all([
      this.prisma.activity.aggregate({
        where: { ownerId, status: 'accepted' },
        _count: { _all: true },
        _sum: { distanceM: true },
      }),
      this.prisma.activity.findMany({
        where: { ownerId, status: 'accepted', startedAt: { gte: new Date(sinceMs) } },
        select: { startedAt: true },
      }),
    ]);
    return {
      activities: totals._count._all,
      distanceM: totals._sum.distanceM ?? 0,
      recentStarts: recent.map((a) => a.startedAt.getTime()),
    };
  }

  createDrop(tx: Prisma.TransactionClient, ownerId: string, activityId: string, speciesId: string) {
    return tx.drop.create({ data: { ownerId, activityId, speciesId }, include: dropInclude });
  }

  /** Ajoute le résultat de la carte au résultat stocké de la sortie. */
  async saveTerritory(
    tx: Prisma.TransactionClient,
    activity: Activity,
    gains: CreatureGainDto[],
    rewards: RunRewards,
    territory: TerritoryOutcome,
  ): Promise<Prisma.JsonValue> {
    const result = {
      gains: gains.map((gain) => ({ ...gain, trainingPoints: { ...gain.trainingPoints } })),
      rewards: rewardsJson(rewards),
      territory: {
        ...territory,
        sieges: territory.sieges.map((siege) => ({ ...siege, center: { ...siege.center } })),
      },
    };
    await tx.activity.update({ where: { id: activity.id }, data: { result } });
    return result;
  }

  listDrops(ownerId: string, statuses: DropStatus[]) {
    return this.prisma.drop.findMany({
      where: { ownerId, status: { in: statuses } },
      orderBy: { id: 'desc' },
      include: dropInclude,
    });
  }

  findDrop(ownerId: string, id: string, db: Db = this.prisma) {
    return db.drop.findFirst({ where: { id, ownerId }, include: dropInclude });
  }

  /** Milieux et dénivelé de la sortie d'un drop (décor du combat) ; `null` si introuvable. */
  async dropTerrain(ownerId: string, dropId: string, db: Db = this.prisma) {
    const drop = await db.drop.findFirst({
      where: { id: dropId, ownerId },
      select: { activity: { select: { terrain: true, elevationGainM: true } } },
    });
    return drop?.activity ?? null;
  }

  /** Météo enregistrée de la sortie d'un drop (JSON brut, à valider par l'appelant). */
  async activityWeather(ownerId: string, activityId: string, db: Db = this.prisma) {
    const activity = await db.activity.findFirst({
      where: { id: activityId, ownerId },
      select: { weather: true },
    });
    return activity?.weather ?? null;
  }

  /**
   * Résout un drop encore ouvert (`from`) ; `null` s'il a changé entre-temps.
   * `captured` reste ouvert (en attente de placement) ; les autres statuts le ferment.
   */
  async resolveDrop(
    tx: Prisma.TransactionClient,
    ownerId: string,
    id: string,
    from: DropStatus[],
    resolution: { status: DropStatus; creatureId?: string | null },
  ) {
    const closes = !OPEN_DROP_STATUSES.includes(resolution.status);
    const { count } = await tx.drop.updateMany({
      where: { id, ownerId, status: { in: from } },
      data: { ...resolution, resolvedAt: closes ? new Date() : null },
    });
    return count === 1 ? this.findDrop(ownerId, id, tx) : null;
  }
}

export const STREAK_LOOKBACK_MS = STREAK_WINDOW_MS;
