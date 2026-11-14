import { Injectable } from '@nestjs/common';
import { garrisonMax, garrisonNow, isVulnerable } from '@runmon/game-core';
import { PrismaService } from '../../../common/database/prisma.service.js';
import {
  type AiProfile,
  type Prisma,
  type Siege,
  type SiegeStatus,
  type Zone,
} from '../../../generated/prisma/client.js';
import type { CellState, ZoneState } from '../domain/territory-rules.js';

type Db = PrismaService | Prisma.TransactionClient;

export type SiegeRecord = Siege & { battle: { id: string } | null };
export type ZoneRecord = Zone & { _count: { cells: number } };

const siegeInclude = { battle: { select: { id: true } } } satisfies Prisma.SiegeInclude;
const assaultInclude = { battle: { select: { id: true } } } satisfies Prisma.AssaultInclude;

export type AssaultRecord = Prisma.AssaultGetPayload<{ include: typeof assaultInclude }>;

/** Garnison d'une zone à un instant donné. */
export interface GarrisonState {
  current: number;
  max: number;
  vulnerable: boolean;
}

const RECENT_ASSAULTS = 30;

/**
 * Accès à la carte. Les cellules sont publiques en lecture (sans révéler leur
 * propriétaire) ; zones et sièges sont toujours filtrés par joueur.
 */
@Injectable()
export class TerritoriesRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Sérialise toutes les écritures de carte : deux sorties qui touchent les
   * mêmes cellules ne peuvent pas se croiser. Pris après le verrou du joueur.
   */
  async lockMap(tx: Prisma.TransactionClient): Promise<void> {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('runmon:territory'))`;
  }

  async findCells(tx: Prisma.TransactionClient, h3: readonly string[]): Promise<CellState[]> {
    if (h3.length === 0) return [];
    return tx.cell.findMany({
      where: { h3: { in: [...h3] } },
      select: { h3: true, ownerId: true, zoneId: true, lastRunAt: true },
    });
  }

  /** Zones avec leur nombre de cellules actives (recourues après `activeSince`). */
  async zoneStates(
    tx: Prisma.TransactionClient,
    zoneIds: readonly string[],
    activeSince: Date,
    now: Date,
  ): Promise<ZoneState[]> {
    if (zoneIds.length === 0) return [];
    const zones = await tx.zone.findMany({ where: { id: { in: [...zoneIds] } } });
    const garrisons = await this.garrisons(zoneIds, now, tx);
    const counts = await tx.cell.groupBy({
      by: ['zoneId'],
      where: { zoneId: { in: [...zoneIds] }, lastRunAt: { gt: activeSince } },
      _count: { _all: true },
    });
    return zones.map((zone) => ({
      id: zone.id,
      ownerId: zone.ownerId,
      defenderCreatureId: zone.defenderCreatureId,
      shieldUntil: zone.shieldUntil,
      activeCellCount: counts.find((count) => count.zoneId === zone.id)?._count._all ?? 0,
      garrison: garrisons.get(zone.id)?.current ?? 0,
    }));
  }

  /**
   * Garnison actuelle des zones : la valeur stockée, remontée avec le temps et
   * plafonnée selon le dernier passage du propriétaire (ADR 0017).
   */
  async garrisons(
    zoneIds: readonly string[],
    now: Date,
    db: Db = this.prisma,
  ): Promise<Map<string, GarrisonState>> {
    const states = new Map<string, GarrisonState>();
    if (zoneIds.length === 0) return states;
    const [zones, visits] = await Promise.all([
      db.zone.findMany({
        where: { id: { in: [...zoneIds] } },
        select: { id: true, garrison: true, garrisonAt: true, createdAt: true },
      }),
      db.cell.groupBy({
        by: ['zoneId'],
        where: { zoneId: { in: [...zoneIds] } },
        _max: { lastRunAt: true },
      }),
    ]);
    const nowMs = now.getTime();
    for (const zone of zones) {
      const visit = visits.find((row) => row.zoneId === zone.id)?._max.lastRunAt ?? zone.createdAt;
      const lastVisitMs = visit.getTime();
      states.set(zone.id, {
        current: garrisonNow({
          garrison: zone.garrison,
          garrisonAtMs: zone.garrisonAt.getTime(),
          lastVisitMs,
          nowMs,
        }),
        max: garrisonMax(lastVisitMs, nowMs),
        vulnerable: isVulnerable(lastVisitMs, nowMs),
      });
    }
    return states;
  }

  async setGarrison(
    tx: Prisma.TransactionClient,
    zoneIds: readonly string[],
    value: number,
    now: Date,
  ) {
    if (zoneIds.length === 0) return;
    await tx.zone.updateMany({
      where: { id: { in: [...zoneIds] } },
      data: { garrison: value, garrisonAt: now },
    });
  }

  async recentSiegeZoneIds(
    tx: Prisma.TransactionClient,
    attackerId: string,
    zoneIds: readonly string[],
    since: Date,
  ): Promise<Set<string>> {
    if (zoneIds.length === 0) return new Set();
    const rows = await tx.siege.findMany({
      where: { attackerId, zoneId: { in: [...zoneIds] }, createdAt: { gt: since } },
      select: { zoneId: true },
    });
    return new Set(rows.flatMap((row) => (row.zoneId ? [row.zoneId] : [])));
  }

  /** Donne des cellules à un joueur (capture ou conquête) ; le recalcul des zones suit. */
  async claimCells(
    tx: Prisma.TransactionClient,
    ownerId: string,
    h3: readonly string[],
    now: Date,
  ): Promise<void> {
    for (const cell of h3) {
      await tx.cell.upsert({
        where: { h3: cell },
        create: { h3: cell, ownerId, capturedAt: now, lastRunAt: now },
        update: { ownerId, zoneId: null, capturedAt: now, lastRunAt: now },
      });
    }
  }

  async refreshCells(
    tx: Prisma.TransactionClient,
    ownerId: string,
    h3: readonly string[],
    now: Date,
  ) {
    if (h3.length === 0) return;
    await tx.cell.updateMany({ where: { ownerId, h3: { in: [...h3] } }, data: { lastRunAt: now } });
  }

  /** Cellules encore détenues par `ownerId` parmi `h3` (l'enjeu d'un siège a pu changer). */
  async ownedAmong(tx: Prisma.TransactionClient, ownerId: string, h3: readonly string[]) {
    const rows = await tx.cell.findMany({
      where: { ownerId, h3: { in: [...h3] } },
      select: { h3: true },
    });
    return rows.map((row) => row.h3);
  }

  ownerCells(tx: Prisma.TransactionClient, ownerId: string) {
    return tx.cell.findMany({ where: { ownerId }, select: { h3: true, zoneId: true } });
  }

  ownerZones(tx: Prisma.TransactionClient, ownerId: string) {
    return tx.zone.findMany({ where: { ownerId } });
  }

  createZone(
    tx: Prisma.TransactionClient,
    ownerId: string,
    data: {
      defenderCreatureId: string | null;
      aiProfile: AiProfile;
      shieldUntil: Date | null;
      garrison?: number;
      garrisonAt?: Date;
    },
  ) {
    return tx.zone.create({ data: { ownerId, ...data } });
  }

  async assignZone(tx: Prisma.TransactionClient, ownerId: string, zoneId: string, h3: string[]) {
    await tx.cell.updateMany({ where: { ownerId, h3: { in: h3 } }, data: { zoneId } });
  }

  async deleteZones(tx: Prisma.TransactionClient, ownerId: string, zoneIds: string[]) {
    if (zoneIds.length === 0) return;
    await tx.zone.deleteMany({ where: { ownerId, id: { in: zoneIds } } });
  }

  async setShield(tx: Prisma.TransactionClient, zoneId: string, until: Date) {
    await tx.zone.updateMany({ where: { id: zoneId }, data: { shieldUntil: until } });
  }

  // --- Lecture de la carte ---------------------------------------------------

  /** Cellules actives parmi `h3` (les cellules d'une zone de carte), avec le bouclier de leur zone. */
  activeCellsAmong(h3: string[], activeSince: Date, take: number) {
    return this.prisma.cell.findMany({
      where: { h3: { in: h3 }, lastRunAt: { gt: activeSince } },
      select: {
        h3: true,
        ownerId: true,
        zoneId: true,
        zone: { select: { shieldUntil: true, defenderCreatureId: true } },
      },
      take,
    });
  }

  listZones(ownerId: string, activeSince: Date): Promise<ZoneRecord[]> {
    return this.prisma.zone.findMany({
      where: { ownerId },
      include: { _count: { select: { cells: { where: { lastRunAt: { gt: activeSince } } } } } },
      orderBy: { id: 'asc' },
    });
  }

  zoneCells(ownerId: string, zoneIds: string[]) {
    return this.prisma.cell.findMany({
      where: { ownerId, zoneId: { in: zoneIds } },
      select: { h3: true, zoneId: true },
    });
  }

  findZone(ownerId: string, zoneId: string, db: Db = this.prisma) {
    return db.zone.findFirst({ where: { id: zoneId, ownerId } });
  }

  /** Zone d'un autre joueur que `viewerId`, si elle a encore des cellules actives. */
  findRivalZone(tx: Prisma.TransactionClient, viewerId: string, zoneId: string, activeSince: Date) {
    return tx.zone.findFirst({
      where: {
        id: zoneId,
        ownerId: { not: viewerId },
        cells: { some: { lastRunAt: { gt: activeSince } } },
      },
    });
  }

  /** Cellules actives du joueur : la base de sa rente. */
  activeCellCount(ownerId: string, activeSince: Date, db: Db = this.prisma): Promise<number> {
    return db.cell.count({ where: { ownerId, lastRunAt: { gt: activeSince } } });
  }

  // --- Assauts à distance ----------------------------------------------------

  createAssault(
    tx: Prisma.TransactionClient,
    data: { zoneId: string; attackerId: string; defenderId: string },
  ) {
    return tx.assault.create({ data });
  }

  findAssaultById(tx: Prisma.TransactionClient, id: string): Promise<AssaultRecord | null> {
    return tx.assault.findUnique({ where: { id }, include: assaultInclude });
  }

  /** Assaut de l'attaquant dont le combat n'est pas terminé, s'il y en a un. */
  findOpenAssault(attackerId: string, db: Db = this.prisma): Promise<AssaultRecord | null> {
    return db.assault.findFirst({
      where: { attackerId, result: null },
      orderBy: { id: 'desc' },
      include: assaultInclude,
    });
  }

  countAssaultsSince(attackerId: string, since: Date, db: Db = this.prisma): Promise<number> {
    return db.assault.count({ where: { attackerId, createdAt: { gte: since } } });
  }

  async assaultedSince(
    tx: Prisma.TransactionClient,
    attackerId: string,
    zoneId: string,
    since: Date,
  ): Promise<boolean> {
    return (
      (await tx.assault.count({ where: { attackerId, zoneId, createdAt: { gte: since } } })) > 0
    );
  }

  /** Points de garnison déjà retirés à une zone par des assauts depuis `since`. */
  async remoteDamageSince(tx: Prisma.TransactionClient, zoneId: string, since: Date) {
    const total = await tx.assault.aggregate({
      where: { zoneId, resolvedAt: { gte: since } },
      _sum: { damage: true },
    });
    return total._sum.damage ?? 0;
  }

  /** Règle un assaut encore ouvert ; `false` s'il l'était déjà. */
  async resolveAssault(
    tx: Prisma.TransactionClient,
    id: string,
    result: 'won' | 'lost',
    damage: number,
    now: Date,
  ): Promise<boolean> {
    const { count } = await tx.assault.updateMany({
      where: { id, result: null },
      data: { result, damage, resolvedAt: now },
    });
    return count === 1;
  }

  listAssaults(playerId: string): Promise<AssaultRecord[]> {
    return this.prisma.assault.findMany({
      where: { OR: [{ attackerId: playerId }, { defenderId: playerId }] },
      orderBy: { id: 'desc' },
      take: RECENT_ASSAULTS,
      include: assaultInclude,
    });
  }

  updateZoneDefense(
    tx: Prisma.TransactionClient,
    zoneId: string,
    data: { defenderCreatureId: string | null; aiProfile: AiProfile },
  ) {
    return tx.zone.update({ where: { id: zoneId }, data });
  }

  // --- Sièges ----------------------------------------------------------------

  createSiege(
    tx: Prisma.TransactionClient,
    data: {
      zoneId: string;
      attackerId: string;
      defenderId: string;
      activityId: string;
      cells: string[];
      expiresAt: Date;
    },
  ): Promise<SiegeRecord> {
    return tx.siege.create({ data, include: siegeInclude });
  }

  findSiege(
    attackerId: string,
    siegeId: string,
    db: Db = this.prisma,
  ): Promise<SiegeRecord | null> {
    return db.siege.findFirst({ where: { id: siegeId, attackerId }, include: siegeInclude });
  }

  findSiegeById(tx: Prisma.TransactionClient, siegeId: string): Promise<SiegeRecord | null> {
    return tx.siege.findUnique({ where: { id: siegeId }, include: siegeInclude });
  }

  expiredSieges(
    tx: Prisma.TransactionClient,
    attackerId: string,
    now: Date,
  ): Promise<SiegeRecord[]> {
    return tx.siege.findMany({
      where: { attackerId, status: 'pending', expiresAt: { lte: now } },
      include: siegeInclude,
      orderBy: { id: 'asc' },
    });
  }

  /** Sièges à jouer, puis ceux de la dernière semaine, en attaque comme en défense. */
  listSieges(playerId: string, since: Date): Promise<SiegeRecord[]> {
    return this.prisma.siege.findMany({
      where: {
        OR: [{ attackerId: playerId }, { defenderId: playerId }],
        AND: [{ OR: [{ status: 'pending' }, { createdAt: { gt: since } }] }],
      },
      include: siegeInclude,
      orderBy: { id: 'desc' },
      take: 50,
    });
  }

  async resolveSiege(
    tx: Prisma.TransactionClient,
    siegeId: string,
    status: Exclude<SiegeStatus, 'pending'>,
    now: Date,
  ) {
    await tx.siege.updateMany({
      where: { id: siegeId, status: 'pending' },
      data: { status, resolvedAt: now },
    });
  }
}
