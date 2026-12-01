import { TERRITORY_MAX_SPAN_DEG } from '@runmon/contracts';

export interface MapRegion {
  latitude: number;
  longitude: number;
  latitudeDelta: number;
  longitudeDelta: number;
}

export interface MapBox {
  minLat: number;
  minLon: number;
  maxLat: number;
  maxLon: number;
}

/** Pas d'arrondi des bornes : un petit déplacement de la carte réutilise le cache. */
const SNAP_DEG = 0.005;

const snapDown = (value: number) => Math.floor(value / SNAP_DEG) * SNAP_DEG;
const snapUp = (value: number) => Math.ceil(value / SNAP_DEG) * SNAP_DEG;
const round = (value: number) => Math.round(value * 1e6) / 1e6;

/**
 * Zone de carte à demander pour la région affichée, alignée sur une grille ;
 * `null` si la région dépasse ce que l'API accepte (trop dézoomé).
 */
export function boxOfRegion(region: MapRegion): MapBox | null {
  const box = {
    minLat: round(snapDown(region.latitude - region.latitudeDelta / 2)),
    maxLat: round(snapUp(region.latitude + region.latitudeDelta / 2)),
    minLon: round(snapDown(region.longitude - region.longitudeDelta / 2)),
    maxLon: round(snapUp(region.longitude + region.longitudeDelta / 2)),
  };
  if (box.maxLat - box.minLat > TERRITORY_MAX_SPAN_DEG) return null;
  if (box.maxLon - box.minLon > TERRITORY_MAX_SPAN_DEG) return null;
  return box;
}

export function boxKey(box: MapBox): string {
  return [box.minLat, box.minLon, box.maxLat, box.maxLon].join(',');
}

/** Couleur d'un token (`#rrggbb`) avec une opacité, pour le remplissage des hexagones. */
export function withAlpha(hex: string, alpha: number): string {
  const byte = Math.round(Math.min(1, Math.max(0, alpha)) * 255);
  return `${hex.slice(0, 7)}${byte.toString(16).padStart(2, '0')}`;
}

/**
 * Ville pilote de la bêta (docs/strategie § 3) : Rouen, centre et quais. C'est là
 * que les territoires vivent ; un joueur sans zone ni position y arrive.
 */
export const PILOT_CITY = { name: 'Rouen', lat: 49.4404, lon: 1.0939 } as const;

/** Au-delà, le joueur regarde une carte loin de la ville pilote. */
const PILOT_RADIUS_KM = 25;

/** Région de départ : la zone du joueur, sinon la ville pilote. */
export function initialRegion(center: { lat: number; lon: number } | null): MapRegion {
  const point = center ?? PILOT_CITY;
  return { latitude: point.lat, longitude: point.lon, latitudeDelta: 0.02, longitudeDelta: 0.02 };
}

/** Distance approchée (km) entre deux points : assez juste à l'échelle d'une ville. */
export function distanceKm(
  a: { lat: number; lon: number },
  b: { lat: number; lon: number },
): number {
  const kmPerDegLat = 111.195;
  const dLat = (a.lat - b.lat) * kmPerDegLat;
  const dLon = (a.lon - b.lon) * kmPerDegLat * Math.cos(((a.lat + b.lat) / 2) * (Math.PI / 180));
  return Math.hypot(dLat, dLon);
}

/** La région affichée est-elle loin de la ville pilote ? */
export function farFromPilot(region: MapRegion): boolean {
  return distanceKm({ lat: region.latitude, lon: region.longitude }, PILOT_CITY) > PILOT_RADIUS_KM;
}
