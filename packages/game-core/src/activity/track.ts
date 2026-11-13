import { RULES } from '../rules.js';

export interface TrackPoint {
  lat: number;
  lon: number;
  /** Horodatage en millisecondes depuis l'époque Unix. */
  t: number;
  /** Altitude en mètres, si le GPS la fournit. */
  alt?: number | null | undefined;
  /** Précision horizontale annoncée par le GPS, en mètres. */
  accuracy?: number | null | undefined;
}

export type TrackRejection = 'TOO_FEW_POINTS' | 'MOSTLY_TOO_FAST';

export interface TrackSummary {
  startedAt: number;
  endedAt: number;
  durationS: number;
  /** Somme de tous les segments, y compris ceux rejetés. */
  rawDistanceM: number;
  /** Distance retenue pour le jeu (segments valides seulement). */
  validDistanceM: number;
  elevationGainM: number;
  /** Distance à vol d'oiseau entre le premier et le dernier point retenus. */
  startEndDistanceM: number;
  tooFastSegments: number;
  gpsJumps: number;
  inaccuratePoints: number;
  rejection: TrackRejection | null;
}

const EARTH_RADIUS_M = 6_371_008.8;

/** Raison du rejet d'un segment entre deux points retenus, ou `null` s'il compte. */
export function segmentRejection(a: TrackPoint, b: TrackPoint): 'gps-jump' | 'too-fast' | null {
  const rules = RULES.track;
  const dt = (b.t - a.t) / 1000;
  const d = haversineM(a, b);
  if (d > rules.jumpDistanceM && dt < rules.jumpWindowS) return 'gps-jump';
  if (d / dt > (rules.maxSpeedKmh * 1000) / 3600) return 'too-fast';
  return null;
}

/** Segments valides d'un tracé (ceux qui comptent pour le jeu), avec leur longueur. */
export function validSegments(
  points: readonly TrackPoint[],
): { a: TrackPoint; b: TrackPoint; distanceM: number }[] {
  const { kept } = cleanTrack(points);
  const segments: { a: TrackPoint; b: TrackPoint; distanceM: number }[] = [];
  for (let i = 1; i < kept.length; i += 1) {
    const a = kept[i - 1];
    const b = kept[i];
    if (!a || !b || segmentRejection(a, b) !== null) continue;
    segments.push({ a, b, distanceM: haversineM(a, b) });
  }
  return segments;
}

export function haversineM(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLon = (b.lon - a.lon) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Points exploitables d'un tracé : précision suffisante, ordre chronologique
 * strict (les doublons d'horodatage sont écartés).
 */
export function cleanTrack(points: readonly TrackPoint[]): {
  kept: TrackPoint[];
  inaccuratePoints: number;
} {
  const maxAccuracy = RULES.track.maxAccuracyM;
  const accurate = points.filter(
    (p) => p.accuracy === undefined || p.accuracy === null || p.accuracy <= maxAccuracy,
  );
  const sorted = [...accurate].sort((a, b) => a.t - b.t);
  const kept: TrackPoint[] = [];
  for (const point of sorted) {
    const last = kept.at(-1);
    if (!last || point.t > last.t) kept.push(point);
  }
  return { kept, inaccuratePoints: points.length - accurate.length };
}

/**
 * Valide un tracé GPS côté serveur (specs 5.5) :
 * - points imprécis ignorés ;
 * - saut GPS (plus de 100 m en moins de 5 s) : segment ignoré ;
 * - segment à plus de 25 km/h : pas parcouru à pied, rejeté ;
 * - si plus de la moitié de la distance est rejetée, l'activité entière l'est (vélo, voiture).
 *
 * Le client n'envoie que des points ; la distance comptée est toujours celle-ci.
 */
export function summarizeTrack(points: readonly TrackPoint[]): TrackSummary {
  const rules = RULES.track;
  const { kept, inaccuratePoints } = cleanTrack(points);

  const first = kept[0];
  const last = kept.at(-1);
  const empty: TrackSummary = {
    startedAt: first?.t ?? 0,
    endedAt: last?.t ?? 0,
    durationS: first && last ? Math.round((last.t - first.t) / 1000) : 0,
    rawDistanceM: 0,
    validDistanceM: 0,
    elevationGainM: 0,
    startEndDistanceM: 0,
    tooFastSegments: 0,
    gpsJumps: 0,
    inaccuratePoints,
    rejection: 'TOO_FEW_POINTS',
  };
  if (!first || !last || kept.length < 2) return empty;

  let rawDistanceM = 0;
  let validDistanceM = 0;
  let tooFastSegments = 0;
  let gpsJumps = 0;

  let elevationGainM = 0;
  let elevationAnchor: number | null = null;

  for (let i = 1; i < kept.length; i += 1) {
    const a = kept[i - 1];
    const b = kept[i];
    if (!a || !b) continue;
    const d = haversineM(a, b);
    rawDistanceM += d;

    const rejection = segmentRejection(a, b);
    if (rejection === 'gps-jump') {
      gpsJumps += 1;
      continue;
    }
    if (rejection === 'too-fast') {
      tooFastSegments += 1;
      continue;
    }
    validDistanceM += d;

    // Dénivelé positif avec hystérésis : seules les montées de plus de quelques
    // mètres comptent, pour ne pas additionner le bruit de l'altitude GPS.
    if (typeof b.alt === 'number') {
      if (elevationAnchor === null) {
        elevationAnchor = typeof a.alt === 'number' ? a.alt : b.alt;
      }
      const delta = b.alt - elevationAnchor;
      if (delta >= rules.elevationHysteresisM) {
        elevationGainM += delta;
        elevationAnchor = b.alt;
      } else if (delta < -rules.elevationHysteresisM) {
        elevationAnchor = b.alt;
      }
    }
  }

  const rejectedShare = rawDistanceM > 0 ? 1 - validDistanceM / rawDistanceM : 0;
  return {
    ...empty,
    rawDistanceM: Math.round(rawDistanceM),
    validDistanceM: Math.round(validDistanceM),
    elevationGainM: Math.round(elevationGainM),
    startEndDistanceM: Math.round(haversineM(first, last)),
    tooFastSegments,
    gpsJumps,
    rejection: rejectedShare > rules.maxRejectedShare ? 'MOSTLY_TOO_FAST' : null,
  };
}

/** Sortie « en ligne » : l'arrivée est loin du départ. */
export function isLinearTrack(summary: Pick<TrackSummary, 'validDistanceM' | 'startEndDistanceM'>) {
  return (
    summary.validDistanceM > 0 &&
    summary.startEndDistanceM >= summary.validDistanceM * RULES.categories.linearMinStartEndShare
  );
}

/** Part de recouvrement temporel de deux activités, rapportée à la plus courte. */
export function timeOverlapRatio(
  a: { startedAt: number; endedAt: number },
  b: { startedAt: number; endedAt: number },
): number {
  const overlap = Math.min(a.endedAt, b.endedAt) - Math.max(a.startedAt, b.startedAt);
  const shortest = Math.min(a.endedAt - a.startedAt, b.endedAt - b.startedAt);
  if (overlap <= 0 || shortest <= 0) return 0;
  return overlap / shortest;
}

/** Même sortie venue de deux sources (chevauchement horaire de plus de 80 %). */
export const DUPLICATE_OVERLAP_RATIO = 0.8;

/**
 * XP créditable pour une sortie, compte tenu de ce qui a déjà été crédité le
 * même jour (plafond quotidien) et du type d'activité.
 */
export function creditableXp(input: {
  validDistanceM: number;
  kind: 'run' | 'walk';
  alreadyCreditedTodayM: number;
}): number {
  const factor = input.kind === 'walk' ? RULES.walkXpFactor : 1;
  const remaining = Math.max(0, RULES.dailyXpCapM - input.alreadyCreditedTodayM);
  return Math.max(0, Math.min(Math.floor(input.validDistanceM * factor), remaining));
}
