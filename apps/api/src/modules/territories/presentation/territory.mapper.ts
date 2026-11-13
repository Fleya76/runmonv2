import type { Siege, TerritoryCell, Zone } from '@runmon/contracts';
import { boundaryOf, centerOf } from '../domain/cells.js';
import type { SiegeRecord, ZoneRecord } from '../infrastructure/territories.repository.js';

export function toCellDto(cell: {
  h3: string;
  mine: boolean;
  zoneId: string | null;
  shielded: boolean;
}): TerritoryCell {
  return {
    h3: cell.h3,
    boundary: boundaryOf(cell.h3),
    owner: cell.mine ? 'mine' : 'rival',
    zoneId: cell.zoneId,
    shielded: cell.shielded,
  };
}

export function toZoneDto({ zone, cells }: { zone: ZoneRecord; cells: string[] }): Zone {
  return {
    id: zone.id,
    cellCount: zone._count.cells,
    center: centerOf(cells),
    defenderCreatureId: zone.defenderCreatureId,
    aiProfile: zone.aiProfile,
    shieldUntil: zone.shieldUntil?.toISOString() ?? null,
    createdAt: zone.createdAt.toISOString(),
  };
}

export function toSiegeDto(siege: SiegeRecord, viewerId: string): Siege {
  return {
    id: siege.id,
    role: siege.attackerId === viewerId ? 'attacker' : 'defender',
    status: siege.status,
    zoneId: siege.zoneId,
    cellCount: siege.cells.length,
    center: centerOf(siege.cells),
    battleId: siege.battle?.id ?? null,
    expiresAt: siege.expiresAt.toISOString(),
    createdAt: siege.createdAt.toISOString(),
    resolvedAt: siege.resolvedAt?.toISOString() ?? null,
  };
}
