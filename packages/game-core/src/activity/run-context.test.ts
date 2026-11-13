import { describe, expect, it } from 'vitest';
import { runContext } from '../test-fixtures.js';
import { addRunToMetrics, EMPTY_RUN_METRICS, isNight, runCategories } from './run-context.js';

describe('runCategories', () => {
  it('classe une sortie ordinaire en Normal', () => {
    expect(runCategories(runContext())).toEqual(['normal']);
  });

  it('active chaque type selon sa condition de sortie', () => {
    const storm = { condition: 'storm', temperatureC: 30, windKmh: 45 } as const;
    expect(
      runCategories(
        runContext({
          weather: storm,
          terrain: ['forest'],
          localHour: 22,
          distanceM: 16_000,
          elevationGainM: 500,
          groupSize: 3,
        }),
      ).sort(),
    ).toEqual(
      ['water', 'fire', 'plant', 'electric', 'earth', 'wind', 'dark', 'endurance', 'social'].sort(),
    );
  });

  it('n’active pas Normal dès qu’un autre type s’applique', () => {
    expect(runCategories(runContext({ localHour: 5 }))).toEqual(['dark']);
  });

  it('se contente du D+ par kilomètre pour le terrain accidenté', () => {
    expect(runCategories(runContext({ distanceM: 3_000, elevationGainM: 60 }))).toEqual(['earth']);
    expect(runCategories(runContext({ distanceM: 500, elevationGainM: 60 }))).toEqual(['normal']);
  });

  it('fonctionne sans météo', () => {
    expect(runCategories(runContext({ weather: null }))).toEqual(['normal']);
  });
});

describe('isNight', () => {
  it('couvre 21 h – 6 h', () => {
    expect([20, 21, 23, 0, 5, 6].map(isNight)).toEqual([false, true, true, true, true, false]);
  });
});

describe('addRunToMetrics', () => {
  it('cumule les compteurs utiles aux évolutions', () => {
    const rainyNight = runContext({
      weather: { condition: 'rain', temperatureC: 10, windKmh: 5 },
      localHour: 22,
      distanceM: 5_000,
      elevationGainM: 30,
    });
    const metrics = addRunToMetrics(addRunToMetrics(EMPTY_RUN_METRICS, rainyNight), rainyNight);
    expect(metrics).toMatchObject({
      runs: 2,
      distanceM: 10_000,
      rainDistanceM: 10_000,
      nightRuns: 2,
      elevationGainM: 60,
      stormRuns: 0,
    });
  });
});
