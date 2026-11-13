// Fabriques partagées par les tests du paquet (exclues du build).
import { type RunContext } from './activity/run-context.js';
import { type TrackPoint } from './activity/track.js';

export function runContext(overrides: Partial<RunContext> = {}): RunContext {
  return {
    kind: 'run',
    distanceM: 8_000,
    durationS: 8 * 360,
    elevationGainM: 40,
    localHour: 10,
    weather: { condition: 'cloudy', temperatureC: 15, windKmh: 10 },
    terrain: [],
    groupSize: 1,
    isLinear: false,
    fasterThanUsual: false,
    ...overrides,
  };
}

/**
 * Tracé en ligne droite vers le nord, un point par `stepS` secondes, à
 * `speedKmh`. Un degré de latitude vaut environ 111,2 km.
 */
export function straightTrack(options: {
  points: number;
  speedKmh: number;
  stepS?: number;
  start?: number;
  alt?: (index: number) => number;
}): TrackPoint[] {
  const stepS = options.stepS ?? 5;
  const metersPerStep = (options.speedKmh / 3.6) * stepS;
  const degPerMeter = 1 / 111_195;
  const start = options.start ?? Date.UTC(2026, 10, 13, 8, 0, 0);
  return Array.from({ length: options.points }, (_, i) => ({
    lat: 48.85 + i * metersPerStep * degPerMeter,
    lon: 2.35,
    t: start + i * stepS * 1000,
    alt: options.alt ? options.alt(i) : null,
  }));
}
