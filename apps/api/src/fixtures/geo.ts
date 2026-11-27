import type { TrackPointDto } from '@runmon/contracts';

/**
 * Géométrie des données de démonstration : tirages reproductibles et boucles GPS
 * plausibles (allure, bruit, dénivelé) que l'ingestion accepte comme de vraies sorties.
 * Fonctions pures, sans base ni réseau.
 */

export interface LatLon {
  lat: number;
  lon: number;
}

/** Contour d'une commune : anneaux extérieurs, en [longitude, latitude] (GeoJSON). */
export type Rings = readonly (readonly (readonly [number, number])[])[];

const M_PER_DEG_LAT = 111_195;
const SAMPLE_S = 5;

/** Générateur pseudo-aléatoire (mulberry32) : même graine, mêmes données. */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

/** Graine stable tirée d'un texte (FNV-1a). */
export function seedFrom(text: string): number {
  let hash = 0x811c9dc5;
  for (const char of text) {
    hash ^= char.codePointAt(0) ?? 0;
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export function between(random: () => number, min: number, max: number): number {
  return min + random() * (max - min);
}

/** Déplace un point de `east`/`north` mètres (approximation locale, suffisante à l'échelle d'une commune). */
export function offset(origin: LatLon, east: number, north: number): LatLon {
  const mPerDegLon = M_PER_DEG_LAT * Math.cos((origin.lat * Math.PI) / 180);
  return { lat: origin.lat + north / M_PER_DEG_LAT, lon: origin.lon + east / mPerDegLon };
}

/** Position de `point` en mètres vers l'est et le nord depuis `origin`. */
export function toLocal(origin: LatLon, point: LatLon): { east: number; north: number } {
  const mPerDegLon = M_PER_DEG_LAT * Math.cos((origin.lat * Math.PI) / 180);
  return {
    east: (point.lon - origin.lon) * mPerDegLon,
    north: (point.lat - origin.lat) * M_PER_DEG_LAT,
  };
}

export function distanceM(a: LatLon, b: LatLon): number {
  const { east, north } = toLocal(a, b);
  return Math.hypot(east, north);
}

/** Point dans le contour (lancer de rayon, sur chaque anneau extérieur). */
export function isInside(point: LatLon, rings: Rings): boolean {
  return rings.some((ring) => {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
      const [xi, yi] = ring[i] ?? [0, 0];
      const [xj, yj] = ring[j] ?? [0, 0];
      const crosses =
        yi > point.lat !== yj > point.lat &&
        point.lon < ((xj - xi) * (point.lat - yi)) / (yj - yi) + xi;
      if (crosses) inside = !inside;
    }
    return inside;
  });
}

/** Point tiré au hasard dans le contour (rejet dans sa boîte englobante). */
export function randomPointInside(rings: Rings, random: () => number): LatLon {
  const all = rings.flat();
  const lons = all.map(([lon]) => lon);
  const lats = all.map(([, lat]) => lat);
  const [minLon, maxLon] = [Math.min(...lons), Math.max(...lons)];
  const [minLat, maxLat] = [Math.min(...lats), Math.max(...lats)];
  for (let attempt = 0; attempt < 1_000; attempt += 1) {
    const point = { lat: between(random, minLat, maxLat), lon: between(random, minLon, maxLon) };
    if (isInside(point, rings)) return point;
  }
  throw new Error('Contour vide : aucun point tiré à l’intérieur.');
}

export interface LoopOptions {
  /** Départ et arrivée de la boucle (le « domicile » du coureur). */
  home: LatLon;
  distanceM: number;
  speedKmh: number;
  startMs: number;
  random: () => number;
  /** Le centre de la boucle reste dans ce contour quand c'est possible. */
  rings?: Rings;
}

/**
 * Boucle irrégulière qui part du domicile et y revient : un polygone de 7 à 11 sommets
 * (rayon bruité), parcouru autant de tours que nécessaire, un point toutes les 5 s,
 * avec une allure et une position légèrement bruitées comme un vrai GPS.
 */
export function loopTrack(options: LoopOptions): TrackPointDto[] {
  const { home, random } = options;
  const vertices = 7 + Math.floor(random() * 5);
  // Une boucle de la distance demandée ; au-delà de ~9 km, plusieurs tours.
  const radius = Math.min(1_400, Math.max(250, options.distanceM / (2 * Math.PI)));
  let center = offset(home, 0, radius);
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const heading = random() * 2 * Math.PI;
    center = offset(home, Math.cos(heading) * radius, Math.sin(heading) * radius);
    if (!options.rings || isInside(center, options.rings)) break;
  }

  // Sommets autour du centre, le premier sur le domicile.
  const fromCenter = toLocal(center, home);
  const startAngle = Math.atan2(fromCenter.north, fromCenter.east);
  const direction = random() < 0.5 ? 1 : -1;
  const drafted: LatLon[] = [home];
  for (let k = 1; k < vertices; k += 1) {
    const angle = startAngle + direction * ((2 * Math.PI * k) / vertices);
    const r = radius * between(random, 0.7, 1.3);
    drafted.push(offset(center, Math.cos(angle) * r, Math.sin(angle) * r));
  }
  drafted.push(home);
  // Mise à l'échelle autour du domicile : un nombre entier de tours fait la distance
  // demandée, et la sortie se termine là où elle a commencé.
  const perimeter = drafted.slice(1).reduce((sum, c, i) => sum + distanceM(drafted[i] ?? c, c), 0);
  const laps = Math.max(1, Math.round(options.distanceM / perimeter));
  const scale = options.distanceM / (laps * perimeter);
  const corners = drafted.map((corner) => {
    const { east, north } = toLocal(home, corner);
    return offset(home, east * scale, north * scale);
  });

  const points: TrackPointDto[] = [];
  const baseAlt = between(random, 80, 150);
  const meanSpeed = options.speedKmh / 3.6;
  let travelled = 0;
  let t = options.startMs;
  let segment = 0;
  let along = 0;
  const emit = (position: LatLon) => {
    const noisy = offset(position, between(random, -3, 3), between(random, -3, 3));
    points.push({
      lat: round(noisy.lat),
      lon: round(noisy.lon),
      t: Math.round(t),
      alt:
        Math.round((baseAlt + 12 * Math.sin(travelled / 700) + between(random, -1, 1)) * 10) / 10,
      accuracy: Math.round(between(random, 3, 9)),
    });
  };

  emit(home);
  while (travelled < options.distanceM) {
    let step = meanSpeed * between(random, 0.9, 1.1) * SAMPLE_S;
    t += SAMPLE_S * 1000;
    travelled += step;
    // Avance le long des côtés du polygone, en enchaînant les tours.
    let position: LatLon = home;
    for (;;) {
      const from = corners[segment] ?? home;
      const to = corners[segment + 1] ?? home;
      const length = distanceM(from, to);
      if (along + step <= length) {
        along += step;
        const ratio = length === 0 ? 0 : along / length;
        position = {
          lat: from.lat + (to.lat - from.lat) * ratio,
          lon: from.lon + (to.lon - from.lon) * ratio,
        };
        break;
      }
      step -= length - along;
      along = 0;
      segment = (segment + 1) % (corners.length - 1);
    }
    emit(position);
  }
  return points;
}

function round(degrees: number): number {
  return Math.round(degrees * 1e6) / 1e6;
}
