import { cellToLatLng } from 'h3-js';

/**
 * Zone pilote de la bêta (stratégie § 6, règle 4) : un rectangle de latitudes et
 * de longitudes. Hors de lui, les sorties ne prennent pas de cellule et la carte
 * n'en montre pas. `null` : pas de limite.
 */
export interface PilotArea {
  minLat: number;
  minLon: number;
  maxLat: number;
  maxLon: number;
}

/** Le centre de la cellule est-il dans la zone pilote ? Sans zone, toujours. */
export function inPilotArea(h3: string, area: PilotArea | null): boolean {
  if (!area) return true;
  const [lat, lon] = cellToLatLng(h3);
  return lat >= area.minLat && lat <= area.maxLat && lon >= area.minLon && lon <= area.maxLon;
}

/** Les cellules gardées par la zone pilote, dans leur ordre. */
export function withinPilotArea(cells: readonly string[], area: PilotArea | null): string[] {
  return area ? cells.filter((h3) => inPilotArea(h3, area)) : [...cells];
}

/** Le rectangle de carte demandé touche-t-il la zone pilote ? Sans zone, toujours. */
export function boxMeetsPilotArea(box: PilotArea, area: PilotArea | null): boolean {
  if (!area) return true;
  return (
    box.minLat <= area.maxLat &&
    box.maxLat >= area.minLat &&
    box.minLon <= area.maxLon &&
    box.maxLon >= area.minLon
  );
}
