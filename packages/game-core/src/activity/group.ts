import { RULES } from '../rules.js';
import { thinTrack } from './gpx.js';
import { haversineM, timeOverlapRatio } from './track.js';

interface Position {
  lat: number;
  lon: number;
}

/** Nombre de points comparés par tracé : assez pour un parcours, borné pour le calcul. */
const SAMPLE = 60;

/**
 * Part des points de `mine` qui passent à moins de `radiusM` d'un point de
 * `theirs`. 1 : même parcours ; 0 : parcours sans rapport.
 */
export function sharedRouteShare(
  mine: readonly Position[],
  theirs: readonly Position[],
  radiusM: number = RULES.group.radiusM,
): number {
  const a = thinTrack(mine, SAMPLE);
  const b = thinTrack(theirs, SAMPLE * 4);
  if (a.length === 0 || b.length === 0) return 0;
  const near = a.filter((point) => b.some((other) => haversineM(point, other) <= radiusM));
  return near.length / a.length;
}

export interface TimedRoute {
  startedAt: number;
  endedAt: number;
  route: readonly Position[];
}

/**
 * Deux sorties faites ensemble (ADR 0016) : elles se recouvrent dans le temps et
 * suivent le même parcours, dans les deux sens (celui qui fait un détour de 10 km
 * autour d'un coureur croisé 500 m ne court pas « avec » lui).
 */
export function ranTogether(mine: TimedRoute, theirs: TimedRoute): boolean {
  const { minTimeOverlap, minSharedRoute } = RULES.group;
  if (timeOverlapRatio(mine, theirs) < minTimeOverlap) return false;
  return (
    sharedRouteShare(mine.route, theirs.route) >= minSharedRoute &&
    sharedRouteShare(theirs.route, mine.route) >= minSharedRoute
  );
}
