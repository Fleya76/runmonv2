import { RULES, summarizeTrack } from '@runmon/game-core';
import { describe, expect, it } from 'vitest';
import {
  distanceM,
  isInside,
  loopTrack,
  randomPointInside,
  type Rings,
  seededRandom,
  seedFrom,
} from './geo.js';

const SQUARE: Rings = [
  [
    [0.9, 49.28],
    [0.97, 49.28],
    [0.97, 49.32],
    [0.9, 49.32],
    [0.9, 49.28],
  ],
];
const HOME = { lat: 49.3013, lon: 0.9485 };
const START = Date.UTC(2026, 10, 10, 8);

function loop(distance: number, speedKmh: number, seed = 1) {
  return loopTrack({
    home: HOME,
    distanceM: distance,
    speedKmh,
    startMs: START,
    random: seededRandom(seed),
    rings: SQUARE,
  });
}

describe('tirages reproductibles', () => {
  it('donne la même suite pour la même graine', () => {
    const a = seededRandom(seedFrom('27582'));
    const b = seededRandom(seedFrom('27582'));
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });

  it('reste dans [0, 1[', () => {
    const random = seededRandom(42);
    for (let i = 0; i < 1_000; i += 1) {
      const value = random();
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });
});

describe('contour', () => {
  it('distingue l’intérieur de l’extérieur', () => {
    expect(isInside(HOME, SQUARE)).toBe(true);
    expect(isInside({ lat: 49.35, lon: 0.95 }, SQUARE)).toBe(false);
  });

  it('tire les points dans le contour', () => {
    const random = seededRandom(7);
    for (let i = 0; i < 50; i += 1)
      expect(isInside(randomPointInside(SQUARE, random), SQUARE)).toBe(true);
  });
});

describe('boucle GPS', () => {
  it('est une course acceptée par les règles, de la distance demandée', () => {
    const points = loop(6_000, 11);
    const summary = summarizeTrack(points);
    expect(summary.rejection).toBeNull();
    expect(summary.validDistanceM).toBeGreaterThan(5_400);
    expect(summary.validDistanceM).toBeLessThan(7_000);
    expect(summary.durationS).toBeGreaterThan(25 * 60);
  });

  it('accepte aussi une marche lente et une longue sortie en plusieurs tours', () => {
    expect(summarizeTrack(loop(3_000, 5, 2)).rejection).toBeNull();
    expect(summarizeTrack(loop(15_000, 12, 3)).rejection).toBeNull();
  });

  it('part du domicile et y revient, sans dépasser la vitesse permise', () => {
    const points = loop(5_000, 12, 4);
    const first = points[0];
    const last = points.at(-1);
    if (!first || !last) throw new Error('trace vide');
    expect(distanceM(first, HOME)).toBeLessThan(10);
    expect(distanceM(last, HOME)).toBeLessThan(50);
    for (let i = 1; i < points.length; i += 1) {
      const [a, b] = [points[i - 1], points[i]];
      if (!a || !b) continue;
      const kmh = (distanceM(a, b) / ((b.t - a.t) / 1000)) * 3.6;
      expect(kmh).toBeLessThan(RULES.track.maxSpeedKmh);
    }
  });

  it('est identique pour la même graine', () => {
    expect(loop(4_000, 10, 9)).toEqual(loop(4_000, 10, 9));
  });
});
