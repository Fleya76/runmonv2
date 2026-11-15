import type { Assault, Siege, TerritoryCell, Zone } from '@runmon/contracts';
import { boundaryOf, centerOf } from '../domain/cells.js';
import type {
  AssaultRecord,
  GarrisonState,
  SiegeRecord,
  ZoneRecord,
} from '../infrastructure/territories.repository.js';

export function toCellDto(cell: {
  h3: string;
  mine: boolean;
  zoneId: string | null;
  shielded: boolean;
  ally: boolean;
  crewTag: string | null;
  defended: boolean;
  garrison: number;
}): TerritoryCell {
  return {
    h3: cell.h3,
    boundary: boundaryOf(cell.h3),
    owner: cell.mine ? 'mine' : 'rival',
    zoneId: cell.zoneId,
    shielded: cell.shielded,
    ally: cell.ally,
    crewTag: cell.crewTag,
    defended: cell.defended,
    garrison: cell.garrison,
  };
}

export function toZoneDto({
  zone,
  cells,
  garrison,
}: {
  zone: ZoneRecord;
  cells: string[];
  garrison: GarrisonState;
}): Zone {
  return {
    id: zone.id,
    cellCount: zone._count.cells,
    center: centerOf(cells),
    defenderCreatureId: zone.defenderCreatureId,
    aiProfile: zone.aiProfile,
    shieldUntil: zone.shieldUntil?.toISOString() ?? null,
    garrison: { current: garrison.current, max: garrison.max },
    vulnerable: garrison.vulnerable,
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

/** Un assaut, du point de vue de `viewerId` (attaquant ou défenseur de la zone). */
export function toAssaultDto(assault: AssaultRecord, viewerId: string): Assault {
  const attacking = assault.attackerId === viewerId;
  const flipped = assault.result === 'won' ? 'lost' : 'won';
  return {
    id: assault.id,
    role: attacking ? 'attacker' : 'defender',
    zoneId: assault.zoneId,
    result: assault.result === null ? null : attacking ? assault.result : flipped,
    damage: assault.damage,
    // Le défenseur ne voit le combat qu'une fois terminé.
    battleId: attacking || assault.result !== null ? (assault.battle?.id ?? null) : null,
    createdAt: assault.createdAt.toISOString(),
  };
}
