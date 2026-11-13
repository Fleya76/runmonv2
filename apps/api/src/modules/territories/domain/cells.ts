import { RULES, type TrackPoint } from '@runmon/game-core';
import { cellToBoundary, cellToLatLng, gridDisk, latLngToCell } from 'h3-js';

const { h3Resolution, minCellDistanceM } = RULES.territory;

/** Longueur maximale d'un morceau de segment attribué à une seule cellule. */
const PIECE_M = 20;

export interface LatLon {
  lat: number;
  lon: number;
}

export function cellOf(point: LatLon): string {
  return latLngToCell(point.lat, point.lon, h3Resolution);
}

/**
 * Distance parcourue dans chaque cellule (specs 5.1). Chaque segment valide est
 * découpé en morceaux de 20 m au plus, attribués à la cellule de leur milieu :
 * un segment à cheval sur deux cellules est partagé entre elles.
 */
export function distanceByCell(
  segments: readonly { a: TrackPoint; b: TrackPoint; distanceM: number }[],
): Map<string, number> {
  const totals = new Map<string, number>();
  for (const { a, b, distanceM } of segments) {
    const pieces = Math.max(1, Math.ceil(distanceM / PIECE_M));
    for (let i = 0; i < pieces; i += 1) {
      const f = (i + 0.5) / pieces;
      const cell = cellOf({ lat: a.lat + (b.lat - a.lat) * f, lon: a.lon + (b.lon - a.lon) * f });
      totals.set(cell, (totals.get(cell) ?? 0) + distanceM / pieces);
    }
  }
  return totals;
}

/** Cellules « capturées » par une sortie : au moins 150 m parcourus dedans. */
export function crossedCells(
  segments: readonly { a: TrackPoint; b: TrackPoint; distanceM: number }[],
): string[] {
  return [...distanceByCell(segments)]
    .filter(([, distanceM]) => distanceM >= minCellDistanceM)
    .map(([cell]) => cell)
    .sort();
}

/** Groupes de cellules contiguës (voisines H3), du plus grand au plus petit. */
export function connectedComponents(cells: Iterable<string>): string[][] {
  const remaining = new Set(cells);
  const components: string[][] = [];
  for (const start of [...remaining].sort()) {
    if (!remaining.has(start)) continue;
    remaining.delete(start);
    const component = [start];
    for (let i = 0; i < component.length; i += 1) {
      const current = component[i];
      if (current === undefined) continue;
      for (const neighbour of gridDisk(current, 1)) {
        if (remaining.delete(neighbour)) component.push(neighbour);
      }
    }
    components.push(component.sort());
  }
  return components.sort((x, y) => y.length - x.length || (x[0] ?? '').localeCompare(y[0] ?? ''));
}

export function boundaryOf(cell: string): LatLon[] {
  return cellToBoundary(cell).map(([lat, lon]) => ({ lat, lon }));
}

/** Centre moyen d'un groupe de cellules (zones petites : la moyenne simple suffit). */
export function centerOf(cells: readonly string[]): LatLon {
  if (cells.length === 0) return { lat: 0, lon: 0 };
  let lat = 0;
  let lon = 0;
  for (const cell of cells) {
    const [cellLat, cellLon] = cellToLatLng(cell);
    lat += cellLat;
    lon += cellLon;
  }
  return { lat: lat / cells.length, lon: lon / cells.length };
}
