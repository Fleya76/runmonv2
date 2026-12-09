import { describe, expect, it } from 'vitest';
import { RULES } from './rules.js';
import { STAT_KEYS, type Stats } from './stats.js';
import { runContext } from './test-fixtures.js';
import { trainingPointsFor, trainingWeights } from './training.js';

const total = (stats: Stats) => STAT_KEYS.reduce((sum, key) => sum + stats[key], 0);

describe('trainingWeights (specs 3.1)', () => {
  it('double le poids des PV au-delà de 15 km, pas à 15 km pile', () => {
    const limit = RULES.categories.enduranceMinDistanceM;
    expect(trainingWeights(runContext({ distanceM: limit, durationS: 5_400 }), 1).hp).toBe(1);
    expect(trainingWeights(runContext({ distanceM: limit + 1, durationS: 5_400 }), 1).hp).toBe(2);
  });

  it('donne à l’ATQ 0,1 par mètre de D+ par km, plafonné à 2', () => {
    const atk = (elevationGainM: number) =>
      trainingWeights(runContext({ distanceM: 10_000, elevationGainM }), 1).atk;
    expect(atk(0)).toBe(0);
    expect(atk(50)).toBeCloseTo(0.5);
    expect(atk(200)).toBe(2);
    expect(atk(1_000)).toBe(2);
  });

  it('donne à la VIT 1 à 6:00/km, 2 à 5:00/km ou plus vite, 0 à 7:00/km ou plus lent', () => {
    const spd = (paceSPerKm: number) =>
      trainingWeights(runContext({ distanceM: 10_000, durationS: paceSPerKm * 10 }), 1).spd;
    expect(spd(360)).toBe(1);
    expect(spd(300)).toBe(2);
    expect(spd(240)).toBe(2);
    expect(spd(420)).toBe(0);
    expect(spd(600)).toBe(0);
  });

  it('ne donne pas de VIT à une marche, même rapide', () => {
    expect(trainingWeights(runContext({ kind: 'walk', durationS: 8 * 300 }), 1).spd).toBe(0);
  });

  it('donne à la DEF 0,5 par sortie des 7 derniers jours, plafonné à 2', () => {
    const def = (runs: number) => trainingWeights(runContext(), runs).def;
    expect(def(0)).toBe(0);
    expect(def(1)).toBe(0.5);
    expect(def(4)).toBe(2);
    expect(def(9)).toBe(2);
  });

  it('reste fini sur une sortie de distance nulle', () => {
    const weights = trainingWeights(runContext({ distanceM: 0, elevationGainM: 30 }), 0);
    expect(weights).toEqual({ hp: 1, atk: 0, spd: 0, def: 0 });
  });
});

describe('trainingPointsFor', () => {
  it('distribue exactement 1 point par kilomètre complet', () => {
    const cases = [
      runContext({ distanceM: 1_000 }),
      runContext({ distanceM: 7_999, durationS: 2_100, elevationGainM: 130 }),
      runContext({ distanceM: 21_100, durationS: 6_300, elevationGainM: 400 }),
      runContext({ kind: 'walk', distanceM: 5_500, durationS: 4_000, elevationGainM: 0 }),
    ];
    for (const context of cases) {
      for (const runs of [0, 1, 3, 7]) {
        const points = trainingPointsFor(context, runs);
        expect(total(points)).toBe(Math.floor(context.distanceM / 1000));
        for (const key of STAT_KEYS) expect(Number.isInteger(points[key])).toBe(true);
      }
    }
  });

  it('attribue le reste aux plus forts restes, dans l’ordre des stats en cas d’égalité', () => {
    // Poids PV 1, ATQ 0, VIT 1, DEF 1 : 10 points font 3,33 chacun, le point restant va aux PV.
    const points = trainingPointsFor(
      runContext({ distanceM: 10_000, durationS: 3_600, elevationGainM: 0 }),
      2,
    );
    expect(points).toEqual({ hp: 4, atk: 0, spd: 3, def: 3 });
  });

  it('met tout en PV sur une marche plate sans autre sortie dans la semaine', () => {
    const points = trainingPointsFor(
      runContext({ kind: 'walk', distanceM: 6_000, durationS: 4_000, elevationGainM: 0 }),
      0,
    );
    expect(points).toEqual({ hp: 6, atk: 0, spd: 0, def: 0 });
  });
});
