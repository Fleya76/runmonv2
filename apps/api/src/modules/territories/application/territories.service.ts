import { Inject, Injectable } from '@nestjs/common';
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
import {
  assaultDamage,
  battleCreature,
  rentFor,
  RULES,
  type TrackPoint,
  validSegments,
} from '@runmon/game-core';
import { polygonToCells } from 'h3-js';
import { AppError } from '../../../common/errors/app-error.js';
import { ENV, type Env } from '../../../config/env.js';
import type { Prisma } from '../../../generated/prisma/client.js';
import { type BattleRecord, BattlesService, battleRewardKey } from '../../battles/index.js';
import { CreaturesRepository, playerNotOnboarded, toCreatureState } from '../../creatures/index.js';
import { CrewRaidWatcher, CrewsRepository } from '../../crews/index.js';
import { EconomyService, utcDayStart } from '../../economy/index.js';
import { notices, NotificationsService } from '../../notifications/index.js';
import { crossedCells } from '../domain/cells.js';
import { boxMeetsPilotArea, withinPilotArea } from '../domain/pilot-area.js';
import { decayCutoff, hoursFrom, planRun, regroupZones } from '../domain/territory-rules.js';
import {
  type AssaultRecord,
  type GarrisonState,
  type SiegeRecord,
  TerritoriesRepository,
  type ZoneRecord,
} from '../infrastructure/territories.repository.js';

const T = RULES.territory;
const G = T.garrison;
const RECENT_SIEGES_MS = 7 * 24 * 3600 * 1000;
const FULL_GARRISON: GarrisonState = { current: G.max, max: G.max, vulnerable: false };

const zoneNotFound = () => AppError.notFound(TerritoryErrorCode.ZoneNotFound, 'Zone introuvable.');
const siegeNotFound = () =>
  AppError.notFound(TerritoryErrorCode.SiegeNotFound, 'Siège introuvable.');

/** Clé du registre de la rente d'un jour UTC : une seule collecte par jour. */
function rentKey(now: Date): string {
  return `rent:${utcDayStart(now).toISOString().slice(0, 10)}`;
}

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
    private readonly economy: EconomyService,
    private readonly crews: CrewsRepository,
    private readonly raids: CrewRaidWatcher,
    private readonly notifications: NotificationsService,
    @Inject(ENV) private readonly env: Env,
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

    // Hors de la zone pilote, une sortie ne prend ni n'assiège aucune cellule.
    const crossed = withinPilotArea(
      crossedCells(validSegments(points)),
      this.env.TERRITORY_PILOT_AREA,
    );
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
      (await this.territories.zoneStates(tx, enemyZoneIds, decayCutoff(now), now)).map((z) => [
        z.id,
        z,
      ]),
    );
    const recent = await this.territories.recentSiegeZoneIds(
      tx,
      runnerId,
      enemyZoneIds,
      hoursFrom(now, -T.siegeCooldownH),
    );
    const allyIds = new Set(await this.crews.crewmateIds(runnerId, tx));
    const plan = planRun({
      runnerId,
      crossed,
      cells,
      zones,
      recentSiegeZoneIds: recent,
      allyIds,
      now,
    });

    const taken = plan.take.flatMap((take) => take.cells);
    await this.territories.claimCells(tx, runnerId, [...plan.claim, ...taken], now);
    await this.territories.refreshCells(tx, runnerId, plan.refresh, now);
    // Passer dans sa zone en courant remet sa garnison au maximum (ADR 0017).
    const visited = new Set(
      plan.refresh.flatMap((h3) => {
        const zoneId = cells.get(h3)?.zoneId;
        return zoneId ? [zoneId] : [];
      }),
    );
    await this.territories.setGarrison(tx, [...visited], G.max, now);

    const losers = new Set(plan.take.map((take) => take.ownerId));
    // Cellules délaissées reprises : leur ancien propriétaire les perd aussi.
    for (const h3 of plan.claim) {
      const previous = cells.get(h3);
      if (previous && previous.ownerId !== runnerId) losers.add(previous.ownerId);
    }
    if (plan.claim.length > 0 || taken.length > 0) await this.regroup(tx, runnerId, now, true);
    for (const ownerId of losers) await this.regroup(tx, ownerId, now, false);

    // Seules les prises alertent : une cellule délaissée depuis 30 jours ne vaut pas une alerte.
    const takenByOwner = new Map<string, number>();
    for (const take of plan.take) {
      takenByOwner.set(take.ownerId, (takenByOwner.get(take.ownerId) ?? 0) + take.cells.length);
    }
    for (const [ownerId, count] of takenByOwner) {
      await this.notifications.notify(
        tx,
        ownerId,
        notices.territoryLost({ eventKey: `run:${activityId}:${ownerId}`, cells: count }),
        now,
      );
    }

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
        // Un morceau détaché garde aussi la garnison de sa zone d'origine.
        ...(origin ? { garrison: origin.garrison, garrisonAt: origin.garrisonAt } : {}),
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
      if (stake.length > 0) {
        await this.notifications.notify(
          tx,
          siege.defenderId,
          notices.territoryLost({ eventKey: `siege:${siege.id}`, cells: stake.length }),
          now,
        );
      }
    } else if (siege.zoneId) {
      await this.territories.setShield(tx, siege.zoneId, hoursFrom(now, T.defenseShieldH));
      await this.notifications.notify(
        tx,
        siege.defenderId,
        notices.siegeHeld({
          siegeId: siege.id,
          battleId: siege.battle?.id ?? null,
          shieldHours: T.defenseShieldH,
        }),
        now,
      );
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
    const area = this.env.TERRITORY_PILOT_AREA;
    const outsidePilotArea = !boxMeetsPilotArea(query, area);
    // Hors de la zone pilote, rien ne s'affiche, même des cellules prises avant la limite.
    const inBox = outsidePilotArea
      ? []
      : withinPilotArea(polygonToCells(polygon, T.h3Resolution), area);
    const rows = await this.territories.activeCellsAmong(
      inBox,
      decayCutoff(now),
      TERRITORY_MAX_CELLS + 1,
    );
    const shown = rows.slice(0, TERRITORY_MAX_CELLS);
    const garrisons = await this.territories.garrisons(
      [...new Set(shown.flatMap((row) => (row.zoneId ? [row.zoneId] : [])))],
      now,
    );
    const allies = new Set(await this.crews.crewmateIds(viewerId));
    const tags = await this.crews.tagsOf([...new Set(shown.map((row) => row.ownerId))]);
    return {
      cells: shown.map((row) => ({
        h3: row.h3,
        mine: row.ownerId === viewerId,
        zoneId: row.zoneId,
        shielded: row.zone?.shieldUntil ? row.zone.shieldUntil.getTime() > now.getTime() : false,
        ally: row.ownerId !== viewerId && allies.has(row.ownerId),
        crewTag: tags.get(row.ownerId) ?? null,
        defended: Boolean(row.zone?.defenderCreatureId),
        garrison: (row.zoneId ? garrisons.get(row.zoneId)?.current : undefined) ?? G.max,
      })),
      truncated: rows.length > TERRITORY_MAX_CELLS,
      outsidePilotArea,
    };
  }

  async zones(
    ownerId: string,
    now = new Date(),
  ): Promise<{ zone: ZoneRecord; cells: string[]; garrison: GarrisonState }[]> {
    const zones = await this.territories.listZones(ownerId, decayCutoff(now));
    const garrisons = await this.territories.garrisons(
      zones.map((zone) => zone.id),
      now,
    );
    const cells = await this.territories.zoneCells(
      ownerId,
      zones.map((zone) => zone.id),
    );
    return zones.map((zone) => ({
      zone,
      cells: cells.filter((cell) => cell.zoneId === zone.id).map((cell) => cell.h3),
      garrison: garrisons.get(zone.id) ?? FULL_GARRISON,
    }));
  }

  // --- Assauts à distance et rente (ADR 0017) --------------------------------

  /** Lance un assaut à distance contre une zone rivale, ou renvoie celui qui est en cours. */
  startAssault(attackerId: string, zoneId: string, now = new Date()): Promise<AssaultRecord> {
    return this.creatures.transaction(async (tx) => {
      if (!(await this.creatures.lockPlayer(tx, attackerId))) throw playerNotOnboarded();
      const open = await this.territories.findOpenAssault(attackerId, tx);
      if (open) return open;

      const zone = await this.territories.findRivalZone(tx, attackerId, zoneId, decayCutoff(now));
      if (!zone) throw zoneNotFound();
      // On n'attaque pas la zone d'un membre de son équipe.
      if ((await this.crews.crewmateIds(attackerId, tx)).includes(zone.ownerId)) {
        throw zoneNotFound();
      }
      const refuse = (code: string, message: string) => AppError.conflict(code, message);
      if (zone.shieldUntil && zone.shieldUntil.getTime() > now.getTime()) {
        throw refuse(TerritoryErrorCode.ZoneShielded, 'Cette zone est protégée par un bouclier.');
      }
      const defender = zone.defenderCreatureId
        ? await this.creatures.findOwned(zone.ownerId, zone.defenderCreatureId, tx)
        : null;
      if (!defender) {
        throw refuse(
          TerritoryErrorCode.ZoneUndefended,
          'Cette zone n’a pas de défenseur : traversez-la en courant pour la prendre.',
        );
      }
      const garrison = (await this.territories.garrisons([zone.id], now, tx)).get(zone.id);
      if (!garrison || garrison.current === 0) {
        throw refuse(
          TerritoryErrorCode.GarrisonDown,
          'La garnison est déjà tombée : il ne reste qu’à traverser la zone en courant.',
        );
      }
      const today = utcDayStart(now);
      if ((await this.territories.countAssaultsSince(attackerId, today, tx)) >= G.assaultsPerDay) {
        throw refuse(
          TerritoryErrorCode.AssaultQuotaReached,
          `Vous avez déjà lancé ${G.assaultsPerDay} assauts aujourd’hui.`,
        );
      }
      if (await this.territories.assaultedSince(tx, attackerId, zone.id, today)) {
        throw refuse(
          TerritoryErrorCode.AssaultAlreadyDone,
          'Vous avez déjà attaqué cette zone aujourd’hui.',
        );
      }
      const active = await this.creatures.findActive(attackerId, tx);
      if (!active) {
        throw refuse(
          BattleErrorCode.NoActiveCreature,
          'Choisissez une créature active pour combattre.',
        );
      }

      const assault = await this.territories.createAssault(tx, {
        zoneId: zone.id,
        attackerId,
        defenderId: zone.ownerId,
      });
      await this.battles.create(
        tx,
        attackerId,
        {
          mode: 'assault',
          assaultId: assault.id,
          opponentProfile: zone.aiProfile,
          clearSky: false,
          teams: {
            a: { creatures: [battleCreature(active.id, toCreatureState(active))] },
            b: { creatures: [battleCreature(defender.id, toCreatureState(defender))] },
          },
        },
        now,
      );
      const created = await this.territories.findAssaultById(tx, assault.id);
      if (!created) throw new Error('Assaut créé introuvable');
      return created;
    });
  }

  /**
   * Suite d'un combat d'assaut terminé : gagné, il entame la garnison de la
   * zone, dans la limite de ce qu'elle peut perdre à distance par jour.
   */
  async onAssaultBattleFinished(
    tx: Prisma.TransactionClient,
    record: BattleRecord,
    result: BattleResultDto,
    now: Date,
  ) {
    if (!record.assaultId) return;
    const assault = await this.territories.findAssaultById(tx, record.assaultId);
    if (!assault || assault.result !== null) return;
    const won = result === 'won';
    let damage = 0;
    let remaining = 0;
    if (won && assault.zoneId) {
      await this.territories.lockMap(tx);
      const garrison = (await this.territories.garrisons([assault.zoneId], now, tx)).get(
        assault.zoneId,
      );
      if (garrison) {
        const lostToday = await this.territories.remoteDamageSince(
          tx,
          assault.zoneId,
          utcDayStart(now),
        );
        damage = assaultDamage(garrison.current, lostToday);
        await this.territories.setGarrison(tx, [assault.zoneId], garrison.current - damage, now);
        remaining = garrison.current - damage;
      }
    }
    if (
      !(await this.territories.resolveAssault(tx, assault.id, won ? 'won' : 'lost', damage, now))
    ) {
      return;
    }
    // Un assaut gagné entame le boss d'équipe de l'attaquant.
    if (won) await this.raids.afterContribution(tx, assault.attackerId, { wins: 1, at: now }, now);
    if (damage > 0) {
      await this.notifications.notify(
        tx,
        assault.defenderId,
        notices.garrisonHit({ assaultId: assault.id, garrison: remaining, max: G.max }),
        now,
      );
    }
    const reward = won ? G.win : G.loss;
    await this.economy.creditFoulees(
      tx,
      assault.attackerId,
      reward.foulees,
      'assault',
      battleRewardKey('assault', assault.id, 'foulees'),
    );
    await this.economy.grantHomeXp(
      tx,
      assault.attackerId,
      reward.xp,
      'assault',
      battleRewardKey('assault', assault.id, 'xp'),
      now,
    );
  }

  async listAssaults(playerId: string, now = new Date()) {
    const [items, used] = await Promise.all([
      this.territories.listAssaults(playerId),
      this.territories.countAssaultsSince(playerId, utcDayStart(now)),
    ]);
    return { items, assaultsLeft: Math.max(0, G.assaultsPerDay - used) };
  }

  /** Rente du jour : selon les cellules tenues en ce moment. */
  async rent(ownerId: string, now = new Date()) {
    const cells = await this.territories.activeCellCount(ownerId, decayCutoff(now));
    const claimedToday = await this.economy.hasEntry(ownerId, rentKey(now));
    return { cells, amount: rentFor(cells), claimedToday };
  }

  /** Collecte la rente du jour, une seule fois (clé du registre). */
  async claimRent(ownerId: string, now = new Date()) {
    return this.creatures.transaction(async (tx) => {
      if (!(await this.creatures.lockPlayer(tx, ownerId))) throw playerNotOnboarded();
      const cells = await this.territories.activeCellCount(ownerId, decayCutoff(now), tx);
      const amount = rentFor(cells);
      await this.economy.creditFoulees(tx, ownerId, amount, 'rent', rentKey(now));
      return { cells, amount, claimedToday: amount > 0 };
    });
  }

  /** Change le défenseur d'une zone (une créature du joueur, ou personne) et son IA. */
  async updateDefense(
    ownerId: string,
    zoneId: string,
    request: UpdateZoneDefenseRequest,
    now = new Date(),
  ): Promise<{ zone: ZoneRecord; cells: string[]; garrison: GarrisonState }> {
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
