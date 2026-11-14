import { describe, expect, it } from 'vitest';
import { ranTogether, sharedRouteShare } from './group.js';

/** Ligne vers le nord de `km` kilomètres, décalée de `offsetM` mètres vers l'est. */
function line(km: number, offsetM = 0, startLat = 48.83) {
  const steps = Math.round(km * 20);
  return Array.from({ length: steps + 1 }, (_, index) => ({
    lat: startLat + (index * 50) / 111_195,
    lon: 2.3 + offsetM / 73_000,
  }));
}

const hour = 3600 * 1000;
const start = Date.UTC(2026, 10, 14, 9);

describe('sharedRouteShare', () => {
  it('vaut 1 pour deux coureurs côte à côte, 0 pour des parcours éloignés', () => {
    expect(sharedRouteShare(line(5), line(5, 15))).toBe(1);
    expect(sharedRouteShare(line(5), line(5, 400))).toBe(0);
  });

  it('mesure la part commune d’un parcours plus long', () => {
    expect(sharedRouteShare(line(10), line(5))).toBeCloseTo(0.5, 1);
    expect(sharedRouteShare(line(5), line(10))).toBe(1);
  });

  it('vaut 0 sans points', () => {
    expect(sharedRouteShare([], line(5))).toBe(0);
  });
});

describe('ranTogether', () => {
  const mine = { startedAt: start, endedAt: start + hour, route: line(8) };

  it('reconnaît une sortie commune, à quelques minutes et mètres près', () => {
    const friend = {
      startedAt: start + 2 * 60_000,
      endedAt: start + hour + 60_000,
      route: line(8, 10),
    };
    expect(ranTogether(mine, friend)).toBe(true);
    expect(ranTogether(friend, mine)).toBe(true);
  });

  it('refuse le même parcours à une autre heure', () => {
    const later = { startedAt: start + 3 * hour, endedAt: start + 4 * hour, route: line(8) };
    expect(ranTogether(mine, later)).toBe(false);
  });

  it('refuse un coureur croisé sur une petite partie du parcours', () => {
    const crossed = { startedAt: start, endedAt: start + hour, route: line(8, 0, 48.83 + 0.06) };
    expect(ranTogether(mine, crossed)).toBe(false);
    const short = { startedAt: start, endedAt: start + hour, route: line(2) };
    expect(ranTogether(mine, short)).toBe(false);
  });
});
