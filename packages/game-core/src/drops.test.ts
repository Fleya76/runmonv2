import { describe, expect, it } from 'vitest';
import { dropChance, eligibleSpecies, rollDrop, streakBonus } from './drops.js';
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
