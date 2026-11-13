import { Injectable } from '@nestjs/common';
import {
  BattleErrorCode,
  CreatureErrorCode,
  type BattleResultDto,
  TERRITORY_MAX_CELLS,
  TERRITORY_MAX_SPAN_DEG,
  TerritoryErrorCode,
  type TerritoryCellsQuery,
  type TerritoryOutcome,
  type UpdateZoneDefenseRequest,
} from '@runmon/contracts';
import { battleCreature, RULES, type TrackPoint, validSegments } from '@runmon/game-core';
import { polygonToCells } from 'h3-js';
import { AppError } from '../../../common/errors/app-error.js';
import type { Prisma } from '../../../generated/prisma/client.js';
import { type BattleRecord, BattlesService } from '../../battles/index.js';
import { CreaturesRepository, toCreatureState } from '../../creatures/index.js';
import { crossedCells } from '../domain/cells.js';
import { decayCutoff, hoursFrom, planRun, regroupZones } from '../domain/territory-rules.js';
import {
  type SiegeRecord,
  TerritoriesRepository,
  type ZoneRecord,
} from '../infrastructure/territories.repository.js';

const T = RULES.territory;
const RECENT_SIEGES_MS = 7 * 24 * 3600 * 1000;

const zoneNotFound = () => AppError.notFound(TerritoryErrorCode.ZoneNotFound, 'Zone introuvable.');
const siegeNotFound = () =>
  AppError.notFound(TerritoryErrorCode.SiegeNotFound, 'Siège introuvable.');

export interface RunTerritory {
  outcome: Omit<TerritoryOutcome, 'sieges'>;
  sieges: SiegeRecord[];
}

@Injectable()
export class TerritoriesService {
  constructor(
    private readonly territories: TerritoriesRepository,
    private readonly creatures: CreaturesRepository,
    private readonly battles: BattlesService,
  ) {}

  // --- Sortie ----------------------------------------------------------------

  /**
   * Ce qu'une sortie acceptée change sur la carte (specs 5.1 et 5.2), dans la
   * transaction de la sortie : captures, entretien, prises sans combat et sièges.
   */
  async applyRun(
    tx: Prisma.TransactionClient,
    runnerId: string,
    activityId: string,
    points: readonly TrackPoint[],
    now: Date,
  ): Promise<RunTerritory> {
    // Les sièges expirés du coureur se règlent avant que la carte ne bouge.
    await this.settleExpired(tx, runnerId, now);

    const crossed = crossedCells(validSegments(points));
    const empty: RunTerritory = {
      outcome: { capturedCells: 0, refreshedCells: 0, takenCells: 0 },
      sieges: [],
    };
    if (crossed.length === 0) return empty;

    await this.territories.lockMap(tx);
    const cells = new Map((await this.territories.findCells(tx, crossed)).map((c) => [c.h3, c]));
    const enemyZoneIds = [
      ...new Set(
        [...cells.values()].flatMap((cell) =>
          cell.ownerId !== runnerId && cell.zoneId ? [cell.zoneId] : [],
        ),
      ),
    ];
    const zones = new Map(
      (await this.territories.zoneStates(tx, enemyZoneIds, decayCutoff(now))).map((z) => [z.id, z]),
    );
    const recent = await this.territories.recentSiegeZoneIds(
      tx,
      runnerId,
      enemyZoneIds,
      hoursFrom(now, -T.siegeCooldownH),
    );
    const plan = planRun({ runnerId, crossed, cells, zones, recentSiegeZoneIds: recent, now });

    const taken = plan.take.flatMap((take) => take.cells);
    await this.territories.claimCells(tx, runnerId, [...plan.claim, ...taken], now);
    await this.territories.refreshCells(tx, runnerId, plan.refresh, now);

    const losers = new Set(plan.take.map((take) => take.ownerId));
    // Cellules délaissées reprises : leur ancien propriétaire les perd aussi.
    for (const h3 of plan.claim) {
      const previous = cells.get(h3);
      if (previous && previous.ownerId !== runnerId) losers.add(previous.ownerId);
    }
    if (plan.claim.length > 0 || taken.length > 0) await this.regroup(tx, runnerId, now, true);
    for (const ownerId of losers) await this.regroup(tx, ownerId, now, false);

    const sieges: SiegeRecord[] = [];
    for (const siege of plan.sieges) {
      sieges.push(
        await this.territories.createSiege(tx, {
          zoneId: siege.zoneId,
          attackerId: runnerId,
          defenderId: siege.defenderId,
          activityId,
          cells: siege.cells,
          expiresAt: hoursFrom(now, T.siegeWindowH),
        }),
      );
    }
    return {
      outcome: {
        capturedCells: plan.claim.length,
        refreshedCells: plan.refresh.length,
        takenCells: taken.length,
      },
      sieges,
    };
  }

  /**
   * Recalcule les zones d'un joueur. Une zone nouvelle formée par ses propres
   * sorties (`gained`) est défendue par sa créature active et protégée 24 h ;
   * un morceau détaché d'une zone garde son défenseur et son bouclier.
   */
  private async regroup(tx: Prisma.TransactionClient, ownerId: string, now: Date, gained: boolean) {
    const cells = await this.territories.ownerCells(tx, ownerId);
    const zones = await this.territories.ownerZones(tx, ownerId);
    const plan = regroupZones(
      cells,
      zones.map((zone) => zone.id),
    );
    const active = gained ? await this.creatures.findActive(ownerId, tx) : null;

    for (const keep of plan.keep) {
      await this.territories.assignZone(tx, ownerId, keep.zoneId, keep.cells);
    }
    for (const create of plan.create) {
      const origin = zones.find((zone) => zone.id === create.inheritFrom);
      const zone = await this.territories.createZone(tx, ownerId, {
        defenderCreatureId: origin ? origin.defenderCreatureId : (active?.id ?? null),
        aiProfile: origin?.aiProfile ?? 'aggressive',
        shieldUntil: origin ? origin.shieldUntil : hoursFrom(now, T.newZoneShieldH),
      });
      await this.territories.assignZone(tx, ownerId, zone.id, create.cells);
    }
    await this.territories.deleteZones(tx, ownerId, plan.remove);
  }

  // --- Sièges ----------------------------------------------------------------

  /**
   * Engage le combat d'un siège (ou le reprend). Zone sans défenseur : les
   * cellules sont prises aussitôt, sans combat.
   */
  startSiege(attackerId: string, siegeId: string, now = new Date()): Promise<SiegeRecord> {
    return this.creatures.transaction(async (tx) => {
      if (!(await this.creatures.lockPlayer(tx, attackerId))) throw siegeNotFound();
      const found = await this.territories.findSiege(attackerId, siegeId, tx);
      if (!found) throw siegeNotFound();
      await this.settleExpired(tx, attackerId, now);
      const siege = await this.territories.findSiegeById(tx, siegeId);
      if (!siege) throw siegeNotFound();
      if (siege.battle || siege.status !== 'pending') return siege;

      const zone = siege.zoneId
        ? await this.territories.findZone(siege.defenderId, siege.zoneId, tx)
        : null;
      const defender = zone?.defenderCreatureId
        ? await this.creatures.findOwned(siege.defenderId, zone.defenderCreatureId, tx)
        : null;
      if (!zone || !defender) {
        await this.resolveSiege(tx, siege, true, now);
        return (await this.territories.findSiegeById(tx, siegeId)) ?? siege;
      }

      const active = await this.creatures.findActive(attackerId, tx);
      if (!active) {
        throw AppError.conflict(
          BattleErrorCode.NoActiveCreature,
          'Choisissez une créature active pour combattre.',
        );
      }
      await this.battles.create(
        tx,
        attackerId,
        {
          mode: 'siege',
          siegeId,
          opponentProfile: zone.aiProfile,
          clearSky: false,
          teams: {
            a: { creatures: [battleCreature(active.id, toCreatureState(active))] },
            b: { creatures: [battleCreature(defender.id, toCreatureState(defender))] },
          },
        },
        now,
      );
      return (await this.territories.findSiegeById(tx, siegeId)) ?? siege;
    });
  }

  /**
   * Règle en combat rapide les sièges de l'attaquant non joués sous 24 h
   * (specs 5.2). Fait à son retour (liste des sièges, sortie suivante), faute
   * de file de travaux : l'attaquant tient alors son verrou.
   */
  private async settleExpired(tx: Prisma.TransactionClient, attackerId: string, now: Date) {
    for (const siege of await this.territories.expiredSieges(tx, attackerId, now)) {
      if (siege.battle) {
        const battle = await this.battles.findBySiege(attackerId, siege.id, tx);
        if (battle) await this.battles.finishNow(tx, attackerId, battle, now);
        continue;
      }
      const zone = siege.zoneId
        ? await this.territories.findZone(siege.defenderId, siege.zoneId, tx)
        : null;
      const defender = zone?.defenderCreatureId
        ? await this.creatures.findOwned(siege.defenderId, zone.defenderCreatureId, tx)
        : null;
      const attacker = await this.creatures.findActive(attackerId, tx);
      if (!zone || !defender) {
        await this.resolveSiege(tx, siege, true, now);
      } else if (!attacker) {
        // Pas de créature pour attaquer : le défenseur garde sa zone.
        await this.resolveSiege(tx, siege, false, now);
      } else {
        await this.battles.create(
          tx,
          attackerId,
          {
            mode: 'siege',
            siegeId: siege.id,
            opponentProfile: zone.aiProfile,
            clearSky: false,
            teams: {
              a: { creatures: [battleCreature(attacker.id, toCreatureState(attacker))] },
              b: { creatures: [battleCreature(defender.id, toCreatureState(defender))] },
            },
          },
          now,
          { finishNow: true },
        );
      }
    }
  }

  /** Suite d'un combat de siège terminé (branchée par `TerritoryHooks`). */
  async onSiegeBattleFinished(
    tx: Prisma.TransactionClient,
    record: BattleRecord,
    result: BattleResultDto,
    now: Date,
  ) {
    if (!record.siegeId) return;
    const siege = await this.territories.findSiegeById(tx, record.siegeId);
    if (siege) await this.resolveSiege(tx, siege, result === 'won', now);
  }

  /**
   * Victoire de l'attaquant : il prend les cellules en jeu encore tenues par le
   * défenseur, dont la zone se scinde. Défense réussie : bouclier de 6 h.
   */
  private async resolveSiege(
    tx: Prisma.TransactionClient,
    siege: SiegeRecord,
    attackerWon: boolean,
    now: Date,
  ) {
    if (siege.status !== 'pending') return;
    await this.territories.lockMap(tx);
    if (attackerWon) {
      const stake = await this.territories.ownedAmong(tx, siege.defenderId, siege.cells);
      await this.territories.claimCells(tx, siege.attackerId, stake, now);
      await this.regroup(tx, siege.attackerId, now, true);
      await this.regroup(tx, siege.defenderId, now, false);
    } else if (siege.zoneId) {
      await this.territories.setShield(tx, siege.zoneId, hoursFrom(now, T.defenseShieldH));
    }
    await this.territories.resolveSiege(tx, siege.id, attackerWon ? 'won' : 'lost', now);
  }

  /** Sièges du joueur : ceux à jouer (expirés d'abord réglés) et ceux de la semaine. */
  async listSieges(playerId: string, now = new Date()): Promise<SiegeRecord[]> {
    await this.creatures.transaction(async (tx) => {
      if (await this.creatures.lockPlayer(tx, playerId))
        await this.settleExpired(tx, playerId, now);
    });
    return this.territories.listSieges(playerId, new Date(now.getTime() - RECENT_SIEGES_MS));
  }

  // --- Carte et zones --------------------------------------------------------

  async cells(viewerId: string, query: TerritoryCellsQuery, now = new Date()) {
    if (
      query.maxLat - query.minLat > TERRITORY_MAX_SPAN_DEG ||
      query.maxLon - query.minLon > TERRITORY_MAX_SPAN_DEG
    ) {
      throw new AppError(
        TerritoryErrorCode.AreaTooLarge,
        400,
        'Zone de carte trop grande : zoomez pour voir les territoires.',
      );
    }
    const polygon: [number, number][] = [
      [query.minLat, query.minLon],
      [query.minLat, query.maxLon],
      [query.maxLat, query.maxLon],
      [query.maxLat, query.minLon],
    ];
    const inBox = polygonToCells(polygon, T.h3Resolution);
    const rows = await this.territories.activeCellsAmong(
      inBox,
      decayCutoff(now),
      TERRITORY_MAX_CELLS + 1,
    );
    return {
      cells: rows.slice(0, TERRITORY_MAX_CELLS).map((row) => ({
        h3: row.h3,
        mine: row.ownerId === viewerId,
        zoneId: row.zoneId,
        shielded: row.zone?.shieldUntil ? row.zone.shieldUntil.getTime() > now.getTime() : false,
      })),
      truncated: rows.length > TERRITORY_MAX_CELLS,
    };
  }

  async zones(ownerId: string, now = new Date()): Promise<{ zone: ZoneRecord; cells: string[] }[]> {
    const zones = await this.territories.listZones(ownerId, decayCutoff(now));
    const cells = await this.territories.zoneCells(
      ownerId,
      zones.map((zone) => zone.id),
    );
    return zones.map((zone) => ({
      zone,
      cells: cells.filter((cell) => cell.zoneId === zone.id).map((cell) => cell.h3),
    }));
  }

  /** Change le défenseur d'une zone (une créature du joueur, ou personne) et son IA. */
  async updateDefense(
    ownerId: string,
    zoneId: string,
    request: UpdateZoneDefenseRequest,
    now = new Date(),
  ): Promise<{ zone: ZoneRecord; cells: string[] }> {
    await this.creatures.transaction(async (tx) => {
      if (!(await this.creatures.lockPlayer(tx, ownerId))) throw zoneNotFound();
      const zone = await this.territories.findZone(ownerId, zoneId, tx);
      if (!zone) throw zoneNotFound();
      if (
        request.defenderCreatureId &&
        !(await this.creatures.findOwned(ownerId, request.defenderCreatureId, tx))
      ) {
        throw AppError.notFound(CreatureErrorCode.NotFound, 'Créature introuvable.');
      }
      await this.territories.updateZoneDefense(tx, zone.id, request);
    });
    // Relu après validation de la transaction : la modification est visible.
    const updated = (await this.zones(ownerId, now)).find((item) => item.zone.id === zoneId);
    if (!updated) throw zoneNotFound();
    return updated;
  }
}
