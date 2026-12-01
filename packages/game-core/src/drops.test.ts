import { describe, expect, it } from 'vitest';
import {
  dropChance,
  dropRolls,
  eligibleSpecies,
  rollDrop,
  rollDrops,
  streakBonus,
} from './drops.js';
import { createRng } from './rng.js';
import { runContext } from './test-fixtures.js';

describe('dropChance', () => {
  it('est nulle sous 1 km et croît avec la distance', () => {
    expect(dropChance(999, 0)).toBe(0);
    expect(dropChance(5_000, 0)).toBeCloseTo(0.5);
    expect(dropChance(50_000, 0)).toBeCloseTo(0.9);
  });

  it('applique le bonus de streak, plafonné à +20 %', () => {
    expect(streakBonus(3)).toBeCloseTo(0.06);
    expect(streakBonus(40)).toBeCloseTo(0.2);
    expect(dropChance(5_000, 40)).toBeCloseTo(0.6);
  });
});

describe('eligibleSpecies', () => {
  const ids = (context: Parameters<typeof eligibleSpecies>[0]) =>
    eligibleSpecies(context).map((s) => s.id);

  it('ne propose que la ligne commune Normal pour une sortie ordinaire', () => {
    expect(ids(runContext())).toEqual(['piaflet']);
  });

  it('exige le milieu des espèces rares et épiques', () => {
    const rain = { condition: 'rain', temperatureC: 12, windKmh: 5 } as const;
    expect(ids(runContext({ weather: rain }))).toEqual(['gouttard']);
    expect(ids(runContext({ weather: rain, terrain: ['pond', 'river'] }))).toEqual([
      'gouttard',
      'tritonnet',
      'loutrillon',
    ]);
  });

  it('applique les seuils de distance, de D+ et de groupe', () => {
    expect(ids(runContext({ elevationGainM: 450 }))).toEqual(['taupiot', 'cabrelan']);
    expect(ids(runContext({ distanceM: 26_000, isLinear: true }))).toEqual([
      'trottinon',
      'pigeolet',
      'cigonnet',
    ]);
    expect(ids(runContext({ groupSize: 6, distanceM: 12_000 }))).toEqual([
      'louvelet',
      'etourniot',
      'huskiot',
    ]);
  });

  it('ne propose jamais de légendaire ni de starter', () => {
    const everything = runContext({
      weather: { condition: 'storm', temperatureC: 35, windKmh: 50 },
      terrain: [
        'forest',
        'conifer',
        'park',
        'trail',
        'pond',
        'river',
        'sea',
        'sand',
        'urban',
        'rural',
      ],
      localHour: 23,
      distanceM: 30_000,
      elevationGainM: 900,
      groupSize: 8,
      isLinear: true,
    });
    const species = eligibleSpecies(everything);
    expect(species.length).toBeGreaterThan(20);
    for (const s of species) {
      expect(s.rarity).not.toBe('legendary');
      expect(s.starter).toBe(false);
      expect(s.stage).toBe(1);
    }
  });
});

describe('rollDrop', () => {
  it('est déterministe pour une même graine', () => {
    const context = runContext({ distanceM: 10_000 });
    for (let seed = 0; seed < 50; seed += 1) {
      expect(rollDrop(context, createRng(seed), { streakWeeks: 0 })?.id).toBe(
        rollDrop(context, createRng(seed), { streakWeeks: 0 })?.id,
      );
    }
  });

  it('suit les taux de rareté relatifs (1 / 0,6 / 0,35)', () => {
    const context = runContext({
      weather: { condition: 'rain', temperatureC: 12, windKmh: 5 },
      terrain: ['pond', 'river'],
      // Sous 15 km : le type Endurance ne s'ajoute pas aux lignes éligibles.
      distanceM: 14_000,
    });
    const counts: Record<string, number> = {};
    const rng = createRng(2026);
    for (let i = 0; i < 20_000; i += 1) {
      const drop = rollDrop(context, rng, { streakWeeks: 0 });
      if (drop) counts[drop.rarity] = (counts[drop.rarity] ?? 0) + 1;
    }
    const total = Object.values(counts).reduce((a, b) => a + b, 0);
    expect(total / 20_000).toBeCloseTo(0.86, 1);
    expect((counts['rare'] ?? 0) / (counts['common'] ?? 1)).toBeCloseTo(0.6, 1);
    expect((counts['epic'] ?? 0) / (counts['common'] ?? 1)).toBeCloseTo(0.35, 1);
  });

  it('ne donne rien sous 1 km', () => {
    expect(rollDrop(runContext({ distanceM: 800 }), createRng(1), { streakWeeks: 10 })).toBeNull();
  });
});

describe('rollDrops (ADR 0013)', () => {
  it('tire une rencontre par tranche de 5 km, 3 au plus', () => {
    expect(dropRolls(4_999)).toBe(1);
    expect(dropRolls(5_000)).toBe(2);
    expect(dropRolls(10_000)).toBe(3);
    expect(dropRolls(42_000)).toBe(3);
  });

  it('garde le premier tirage de rollDrop pour une même graine', () => {
    const context = runContext({ distanceM: 12_000 });
    for (let seed = 0; seed < 50; seed += 1) {
      const single = rollDrop(context, createRng(seed), { streakWeeks: 0 });
      const all = rollDrops(context, createRng(seed), { streakWeeks: 0 });
      if (single) expect(all[0]?.id).toBe(single.id);
      expect(all.length).toBeLessThanOrEqual(3);
    }
  });

  it('donne en moyenne plus de rencontres aux sorties longues', () => {
    const average = (distanceM: number) => {
      const rng = createRng(7);
      let total = 0;
      for (let i = 0; i < 5_000; i += 1) {
        total += rollDrops(runContext({ distanceM }), rng, { streakWeeks: 0 }).length;
      }
      return total / 5_000;
    };
    // 4 km : un tirage à 46 %. 12 km : 78 % + deux tirages à 50 %.
    expect(average(4_000)).toBeCloseTo(0.46, 1);
    expect(average(12_000)).toBeCloseTo(1.78, 1);
  });

  it('ne donne rien sous 1 km', () => {
    expect(rollDrops(runContext({ distanceM: 800 }), createRng(1), { streakWeeks: 0 })).toEqual([]);
  });
});

describe('rollDrops, première sortie (règles v6)', () => {
  const rain = { condition: 'rain', temperatureC: 12, windKmh: 5 } as const;

  it('garantit une rencontre commune dès 500 m, quelle que soit la graine', () => {
    const context = runContext({ distanceM: 800, weather: rain, terrain: ['pond', 'river'] });
    for (let seed = 0; seed < 50; seed += 1) {
      const [first] = rollDrops(context, createRng(seed), { streakWeeks: 0, firstRun: true });
      expect(first?.rarity).toBe('common');
    }
  });

  it('ne garantit rien sous 500 m', () => {
    const context = runContext({ distanceM: 400 });
    expect(rollDrops(context, createRng(1), { streakWeeks: 0, firstRun: true })).toEqual([]);
  });

  it('garde les tirages supplémentaires d’une sortie longue', () => {
    const counts = Array.from(
      { length: 50 },
      (_, seed) =>
        rollDrops(runContext({ distanceM: 12_000 }), createRng(seed), {
          streakWeeks: 0,
          firstRun: true,
        }).length,
    );
    expect(counts.every((count) => count >= 1)).toBe(true);
    expect(counts.some((count) => count > 1)).toBe(true);
  });
});
