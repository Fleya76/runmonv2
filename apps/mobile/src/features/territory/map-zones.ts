import type { TerritoryCell } from '@runmon/contracts';
import type { MapRegion } from './map-geometry';

/**
 * Ce qui compte pour lire une zone sur la carte :
 * - `defended` : il faut battre son défenseur (siège) pour la prendre ;
 * - `open` : elle se prend en la traversant en courant, sans combat
 *   (pas de défenseur, ou garnison tombée à 0).
 */
export type ZoneState = 'defended' | 'open';

export type ZoneSide = 'mine' | 'ally' | 'rival';

/**
 * Garnison à surveiller : un assaut gagné retire 30 points (ADR 0017), donc à 30 ou
 * moins, le prochain assaut ouvre la zone.
 */
export const LOW_GARRISON = 30;

/** Au-delà de cet écart de latitude, les pictogrammes encombreraient la carte. */
export const MARKERS_MAX_LATITUDE_DELTA = 0.04;

type CellFacts = Pick<TerritoryCell, 'defended' | 'garrison'>;

export function zoneState(cell: CellFacts): ZoneState {
  return cell.defended && cell.garrison > 0 ? 'defended' : 'open';
}

export function cellSide(cell: Pick<TerritoryCell, 'owner' | 'ally'>): ZoneSide {
  if (cell.owner === 'mine') return 'mine';
  return cell.ally ? 'ally' : 'rival';
}

export interface ZoneMarker {
  zoneId: string;
  side: ZoneSide;
  state: ZoneState;
  garrison: number;
  shielded: boolean;
  /** Une de vos zones à protéger : sans défenseur, ouverte ou à garnison basse. */
  alert: boolean;
  /** Cellule qui porte le pictogramme : celle de la zone la plus proche de son centre. */
  h3: string;
  coordinate: { latitude: number; longitude: number };
}

function cellCenter(cell: Pick<TerritoryCell, 'boundary'>): { lat: number; lon: number } {
  const count = cell.boundary.length || 1;
  const sum = cell.boundary.reduce(
    (acc, point) => ({ lat: acc.lat + point.lat, lon: acc.lon + point.lon }),
    { lat: 0, lon: 0 },
  );
  return { lat: sum.lat / count, lon: sum.lon / count };
}

/**
 * Un pictogramme par zone visible. Il est posé sur une cellule de la zone (et non sur
 * son barycentre, qui peut tomber hors d'une zone en forme de U).
 */
export function zoneMarkers(cells: readonly TerritoryCell[]): ZoneMarker[] {
  const groups = new Map<string, TerritoryCell[]>();
  for (const cell of cells) {
    if (!cell.zoneId) continue;
    const group = groups.get(cell.zoneId);
    if (group) group.push(cell);
    else groups.set(cell.zoneId, [cell]);
  }

  return [...groups.entries()].map(([zoneId, group]) => {
    const centers = group.map((cell) => ({ cell, center: cellCenter(cell) }));
    const mean = {
      lat: centers.reduce((sum, { center }) => sum + center.lat, 0) / centers.length,
      lon: centers.reduce((sum, { center }) => sum + center.lon, 0) / centers.length,
    };
    const distance = (point: { lat: number; lon: number }) =>
      (point.lat - mean.lat) ** 2 + (point.lon - mean.lon) ** 2;
    const anchor = centers.reduce((best, next) =>
      distance(next.center) < distance(best.center) ? next : best,
    );
    // Défense, garnison et bouclier sont ceux de la zone : identiques sur toutes ses cellules.
    const { cell } = anchor;
    const side = cellSide(cell);
    const state = zoneState(cell);
    return {
      zoneId,
      side,
      state,
      garrison: cell.garrison,
      shielded: cell.shielded,
      alert: side === 'mine' && (state === 'open' || cell.garrison <= LOW_GARRISON),
      h3: cell.h3,
      coordinate: { latitude: anchor.center.lat, longitude: anchor.center.lon },
    };
  });
}

export function showsZoneMarkers(region: Pick<MapRegion, 'latitudeDelta'>): boolean {
  return region.latitudeDelta <= MARKERS_MAX_LATITUDE_DELTA;
}

const SIDE_LABEL: Record<ZoneSide, string> = {
  mine: 'Votre zone',
  ally: 'Zone alliée',
  rival: 'Zone rivale',
};

/** Description d'un pictogramme pour les lecteurs d'écran. */
export function zoneMarkerLabel(marker: ZoneMarker): string {
  const parts = [SIDE_LABEL[marker.side]];
  if (marker.state === 'defended') {
    parts.push(`défendue par une créature, garnison ${marker.garrison} sur 100`);
  } else {
    parts.push('ouverte : elle se prend en courant, sans combat');
  }
  if (marker.shielded) parts.push('protégée par un bouclier');
  if (marker.alert) parts.push('à renforcer : touchez pour modifier sa défense');
  return parts.join(', ');
}
