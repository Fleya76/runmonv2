import { ACTIVITY_MAX_POINTS, type TrackPointDto } from '@runmon/contracts';
import { thinTrack } from '@runmon/game-core';

/** Limites d'altitude de `trackPointSchema` : au-delà, la mesure est ignorée. */
const MIN_ALTITUDE_M = -500;
const MAX_ALTITUDE_M = 9_000;

export type HealthAccess = 'granted' | 'denied' | 'unavailable';

export interface HealthWorkout {
  id: string;
  kind: 'run' | 'walk';
  startedAt: Date;
  endedAt: Date;
}

export interface HealthRoutePoint {
  lat: number;
  lon: number;
  /** Millisecondes depuis l'époque Unix. */
  t: number;
  alt?: number | null;
  accuracy?: number | null;
}

/** Apple Santé ou Health Connect, vus de la même façon par l'écran d'import. */
export interface HealthSource {
  requestAccess(): Promise<HealthAccess>;
  listWorkouts(since: Date): Promise<HealthWorkout[]>;
  readRoute(workoutId: string): Promise<HealthRoutePoint[]>;
}

/**
 * Convertit un parcours en points acceptés par l'API : points invalides retirés (une
 * précision négative signale une position invalide sur iOS), ordre chronologique, un seul
 * point par horodatage, et trace allégée si elle dépasse la limite.
 */
export function toTrackPoints(
  route: readonly HealthRoutePoint[],
  maxPoints = ACTIVITY_MAX_POINTS,
): TrackPointDto[] {
  const byTime = new Map<number, TrackPointDto>();
  for (const point of route) {
    const t = Math.round(point.t);
    const validPosition =
      Number.isFinite(point.lat) &&
      Number.isFinite(point.lon) &&
      Math.abs(point.lat) <= 90 &&
      Math.abs(point.lon) <= 180;
    if (!validPosition || !Number.isFinite(t) || t <= 0) continue;
    if (typeof point.accuracy === 'number' && point.accuracy < 0) continue;
    if (byTime.has(t)) continue;
    const alt = point.alt;
    byTime.set(t, {
      lat: point.lat,
      lon: point.lon,
      t,
      alt:
        typeof alt === 'number' &&
        Number.isFinite(alt) &&
        alt >= MIN_ALTITUDE_M &&
        alt <= MAX_ALTITUDE_M
          ? alt
          : null,
      accuracy: point.accuracy ?? null,
    });
  }
  const sorted = [...byTime.values()].sort((a, b) => a.t - b.t);
  return thinTrack(sorted, maxPoints);
}

/**
 * Forme un UUID stable à partir de l'empreinte SHA-256 (hexadécimale) d'une séance :
 * réimporter la même séance ne la compte qu'une fois, et l'identifiant du magasin de santé
 * n'est pas envoyé au serveur.
 */
export function uuidFromHash(hex: string): string {
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    `4${hex.slice(13, 16)}`,
    `a${hex.slice(17, 20)}`,
    hex.slice(20, 32),
  ].join('-');
}

/** Séances les plus récentes d'abord. */
export function latestWorkouts(workouts: readonly HealthWorkout[], limit: number): HealthWorkout[] {
  return [...workouts]
    .sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime())
    .slice(0, limit);
}
