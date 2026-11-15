import { RULES } from '@runmon/game-core';
import { connectedComponents } from './cells.js';

const T = RULES.territory;
const HOUR_MS = 3600 * 1000;
const DAY_MS = 24 * HOUR_MS;

export interface CellState {
  h3: string;
  ownerId: string;
  zoneId: string | null;
  lastRunAt: Date;
}

export interface ZoneState {
  id: string;
  ownerId: string;
  defenderCreatureId: string | null;
  shieldUntil: Date | null;
  /** Cellules actives (recourues depuis moins de 30 jours). */
  activeCellCount: number;
  /** Garnison actuelle (ADR 0017) ; à 0, la zone se prend sans combat. */
  garrison: number;
}

/** Une cellule non recourue depuis 30 jours redevient neutre (specs 5.2, entretien). */
export function decayCutoff(now: Date): Date {
  return new Date(now.getTime() - T.cellDecayDays * DAY_MS);
}

export function isActive(cell: Pick<CellState, 'lastRunAt'>, now: Date): boolean {
  return cell.lastRunAt.getTime() > decayCutoff(now).getTime();
}

export function isShielded(zone: Pick<ZoneState, 'shieldUntil'>, now: Date): boolean {
  return zone.shieldUntil !== null && zone.shieldUntil.getTime() > now.getTime();
}

export const hoursFrom = (now: Date, hours: number) => new Date(now.getTime() + hours * HOUR_MS);

export interface RunPlan {
  /** Cellules neutres (ou délaissées) prises par le coureur. */
  claim: string[];
  /** Cellules du coureur, entretenues. */
  refresh: string[];
  /** Zones ennemies sans défenseur ou à la garnison tombée : cellules prises sans combat. */
  take: { zoneId: string; ownerId: string; cells: string[] }[];
  /** Zones ennemies défendues : un siège à jouer. */
  sieges: { zoneId: string; defenderId: string; cells: string[] }[];
}

/**
 * Ce qu'une sortie change sur la carte (specs 5.1 et 5.2). Une zone ennemie
 * n'est attaquée que si la sortie traverse au moins 30 % de ses cellules
 * actives, hors bouclier, et au plus une fois par 24 h par le même coureur.
 */
export function planRun(input: {
  runnerId: string;
  crossed: readonly string[];
  cells: ReadonlyMap<string, CellState>;
  zones: ReadonlyMap<string, ZoneState>;
  /** Zones déjà assiégées par ce coureur dans les dernières 24 h. */
  recentSiegeZoneIds: ReadonlySet<string>;
  /** Membres de l'équipe du coureur (ADR 0019) : on ne s'attaque pas entre alliés. */
  allyIds?: ReadonlySet<string>;
  now: Date;
}): RunPlan {
  const plan: RunPlan = { claim: [], refresh: [], take: [], sieges: [] };
  const enemyByZone = new Map<string, string[]>();

  for (const h3 of input.crossed) {
    const cell = input.cells.get(h3);
    if (!cell || !isActive(cell, input.now)) plan.claim.push(h3);
    else if (cell.ownerId === input.runnerId) plan.refresh.push(h3);
    else if (input.allyIds?.has(cell.ownerId)) continue;
    else if (cell.zoneId)
      enemyByZone.set(cell.zoneId, [...(enemyByZone.get(cell.zoneId) ?? []), h3]);
  }

  for (const [zoneId, cells] of enemyByZone) {
    const zone = input.zones.get(zoneId);
    if (!zone || zone.activeCellCount === 0) continue;
    if (cells.length / zone.activeCellCount < T.siegeMinShare) continue;
    if (isShielded(zone, input.now) || input.recentSiegeZoneIds.has(zoneId)) continue;
    if (zone.defenderCreatureId === null || zone.garrison === 0) {
      plan.take.push({ zoneId, ownerId: zone.ownerId, cells });
    } else {
      plan.sieges.push({ zoneId, defenderId: zone.ownerId, cells });
    }
  }
  return plan;
}

export interface ZoneRegrouping {
  /** Zones existantes conservées, avec leurs nouvelles cellules. */
  keep: { zoneId: string; cells: string[] }[];
  /**
   * Nouvelles zones. `inheritFrom` : zone scindée dont elles reprennent le
   * défenseur et le bouclier ; `null` : zone nouvelle.
   */
  create: { inheritFrom: string | null; cells: string[] }[];
  /** Zones disparues (fusionnées ou vidées). */
  remove: string[];
}

/**
 * Regroupe les cellules d'un joueur en zones contiguës. Chaque groupe reprend
 * la zone qui y détient le plus de cellules (la plus ancienne en cas
 * d'égalité) ; un groupe détaché d'une zone déjà reprise devient une nouvelle
 * zone qui hérite de son défenseur.
 */
export function regroupZones(
  cells: readonly { h3: string; zoneId: string | null }[],
  existingZoneIds: readonly string[],
): ZoneRegrouping {
  const zoneOf = new Map(cells.map((cell) => [cell.h3, cell.zoneId]));
  const used = new Set<string>();
  const result: ZoneRegrouping = { keep: [], create: [], remove: [] };

  for (const component of connectedComponents(zoneOf.keys())) {
    const counts = new Map<string, number>();
    for (const h3 of component) {
      const zoneId = zoneOf.get(h3);
      if (zoneId) counts.set(zoneId, (counts.get(zoneId) ?? 0) + 1);
    }
    // uuid v7 : l'ordre des identifiants est l'ordre de création.
    const candidates = [...counts].sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0]));
    const free = candidates.find(([zoneId]) => !used.has(zoneId));
    if (free) {
      used.add(free[0]);
      result.keep.push({ zoneId: free[0], cells: component });
    } else {
      result.create.push({ inheritFrom: candidates[0]?.[0] ?? null, cells: component });
    }
  }
  result.remove = existingZoneIds.filter((zoneId) => !used.has(zoneId));
  return result;
}
