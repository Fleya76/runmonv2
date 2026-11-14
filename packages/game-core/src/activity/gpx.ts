import { type TrackPoint } from './track.js';

export type GpxError = 'NO_TRACK_POINTS' | 'NO_TIMESTAMPS';

export type GpxResult = { ok: true; points: TrackPoint[] } | { ok: false; error: GpxError };

const TRACK_POINT = /<trkpt\b([^>]*?)(?:\/>|>([\s\S]*?)<\/trkpt>)/g;

function attribute(attributes: string, name: string): number | null {
  const match = new RegExp(`\\b${name}\\s*=\\s*["']([^"']+)["']`).exec(attributes);
  if (!match?.[1]) return null;
  const value = Number(match[1]);
  return Number.isFinite(value) ? value : null;
}

function element(body: string, name: string): string | null {
  const match = new RegExp(`<${name}>\\s*([^<]+?)\\s*</${name}>`).exec(body);
  return match?.[1] ?? null;
}

/**
 * Lit les points d'un fichier GPX (montre, autre application). Seuls les points
 * de trace (`trkpt`) datés sont gardés : sans horodatage, ni vitesse ni
 * anti-triche ne sont possibles. Lecture volontairement minimale : on ne lit que
 * des nombres et des dates, jamais de balises arbitraires.
 */
export function parseGpx(xml: string): GpxResult {
  const points: TrackPoint[] = [];
  let found = 0;
  for (const match of xml.matchAll(TRACK_POINT)) {
    found += 1;
    const lat = attribute(match[1] ?? '', 'lat');
    const lon = attribute(match[1] ?? '', 'lon');
    const body = match[2] ?? '';
    const time = Date.parse(element(body, 'time') ?? '');
    if (lat === null || lon === null || Number.isNaN(time)) continue;
    if (lat < -90 || lat > 90 || lon < -180 || lon > 180) continue;
    const ele = Number(element(body, 'ele') ?? Number.NaN);
    points.push({ lat, lon, t: time, alt: Number.isFinite(ele) ? ele : null });
  }
  if (found === 0) return { ok: false, error: 'NO_TRACK_POINTS' };
  if (points.length === 0) return { ok: false, error: 'NO_TIMESTAMPS' };
  points.sort((a, b) => a.t - b.t);
  return { ok: true, points };
}

/**
 * Réduit une trace à `max` points au plus, régulièrement espacés, en gardant le
 * premier et le dernier (les montres enregistrent parfois un point par seconde).
 */
export function thinTrack<T>(points: readonly T[], max: number): T[] {
  if (points.length <= max || max < 2) return [...points];
  const step = (points.length - 1) / (max - 1);
  return Array.from({ length: max }, (_, index) => points[Math.round(index * step)]).filter(
    (point): point is T => point !== undefined,
  );
}
