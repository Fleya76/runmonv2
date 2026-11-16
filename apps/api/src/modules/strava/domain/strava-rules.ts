import type { TrackPointDto } from '@runmon/contracts';

/** Sports Strava importés, et le genre de sortie RunMon qui leur correspond (ADR 0026). */
const KIND_BY_SPORT: Readonly<Record<string, 'run' | 'walk'>> = {
  Run: 'run',
  TrailRun: 'run',
  Walk: 'walk',
  Hike: 'walk',
};

/**
 * Genre de sortie d'une activité Strava, ou `null` si elle ne s'importe pas :
 * autre sport, saisie à la main, ou sur tapis (pas de trace GPS).
 */
export function importableKind(activity: {
  sportType: string;
  manual: boolean;
  trainer: boolean;
}): 'run' | 'walk' | null {
  if (activity.manual || activity.trainer) return null;
  return KIND_BY_SPORT[activity.sportType] ?? null;
}

export interface StravaStreams {
  /** Secondes depuis le départ. */
  time: readonly number[];
  latlng: readonly (readonly [number, number])[];
  altitude: readonly number[] | null;
}

/** Trace RunMon à partir des flux Strava ; les points incomplets sont ignorés. */
export function toTrackPoints(startDate: Date, streams: StravaStreams): TrackPointDto[] {
  const start = startDate.getTime();
  const points: TrackPointDto[] = [];
  const count = Math.min(streams.time.length, streams.latlng.length);
  for (let index = 0; index < count; index += 1) {
    const position = streams.latlng[index];
    const seconds = streams.time[index];
    if (!position || seconds === undefined) continue;
    const [lat, lon] = position;
    const alt = streams.altitude?.[index];
    points.push({
      lat,
      lon,
      t: start + Math.round(seconds * 1000),
      alt: alt === undefined ? null : Math.max(-500, Math.min(9_000, alt)),
      accuracy: null,
    });
  }
  return points;
}

/** Scope demandé : les activités, privées comprises (beaucoup de coureurs les masquent). */
export const STRAVA_SCOPE = 'activity:read_all';

/** Le joueur a bien accordé la lecture de ses activités (il peut décocher la case). */
export function grantsActivityRead(scope: string | undefined): boolean {
  const granted = (scope ?? '').split(',').map((item) => item.trim());
  return granted.includes('activity:read') || granted.includes('activity:read_all');
}

/**
 * Adresse de retour vers l'app acceptée : un des préfixes configurés, sans
 * espace ni caractère de contrôle. Empêche de faire de l'API une redirection
 * ouverte vers n'importe quel site.
 */
export function isAllowedReturnUrl(url: string, prefixes: readonly string[]): boolean {
  // Espaces et caractères de contrôle (code ≤ 0x20) : jamais dans une adresse de retour.
  if ([...url].some((char) => char.charCodeAt(0) <= 0x20)) return false;
  try {
    new URL(url);
  } catch {
    return false;
  }
  return prefixes.some((prefix) => url.startsWith(prefix));
}

/** L'adresse de retour, avec l'issue de l'autorisation. */
export function returnWith(url: string, status: string): string {
  const target = new URL(url);
  target.searchParams.set('status', status);
  return target.toString();
}
