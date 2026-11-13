import { describe, expect, it } from 'vitest';
import { addLocation, liveStats, type LocationSample, startSession } from './run-session';

const t0 = Date.UTC(2026, 10, 13, 8);

/** Position à `meters` au nord du point de départ, `seconds` après le départ. */
function sample(
  meters: number,
  seconds: number,
  extra: Partial<LocationSample> = {},
): LocationSample {
  return {
    timestamp: t0 + seconds * 1000,
    coords: { latitude: 48.85 + meters / 111_195, longitude: 2.35, altitude: 35, accuracy: 5 },
    ...extra,
  };
}

describe('session de course', () => {
  it('accumule les positions et mesure la distance comme le serveur', () => {
    let session = startSession('id', 'run', t0);
    for (let i = 0; i <= 60; i += 1) session = addLocation(session, sample(i * 14, i * 5));
    const stats = liveStats(session, t0 + 300_000);
    expect(session.points).toHaveLength(61);
    expect(stats.distanceM).toBeGreaterThan(830);
    expect(stats.distanceM).toBeLessThan(850);
    expect(stats.elapsedS).toBe(300);
    expect(stats.tooShort).toBe(false);
  });

  it('ignore les positions simulées et imprécises', () => {
    let session = startSession('id', 'run', t0);
    session = addLocation(session, sample(0, 0, { mocked: true }));
    session = addLocation(session, {
      ...sample(10, 5),
      coords: { ...sample(10, 5).coords, accuracy: 120 },
    });
    expect(session.points).toHaveLength(0);
    expect(session).toMatchObject({ mockedPoints: 1, inaccuratePoints: 1 });
  });

  it('ignore une position plus ancienne que la précédente', () => {
    let session = startSession('id', 'run', t0);
    session = addLocation(session, sample(0, 10));
    session = addLocation(session, sample(5, 5));
    expect(session.points).toHaveLength(1);
  });

  it('signale une sortie trop courte ou trop rapide', () => {
    expect(liveStats(startSession('id', 'run', t0), t0).tooShort).toBe(true);
    let car = startSession('id', 'run', t0);
    for (let i = 0; i <= 20; i += 1) car = addLocation(car, sample(i * 100, i * 5));
    expect(liveStats(car, t0 + 100_000).tooFast).toBe(true);
  });
});
