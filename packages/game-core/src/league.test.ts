import { describe, expect, it } from 'vitest';
import { EMPTY_RUN_METRICS } from './activity/run-context.js';
import { creatureLevel } from './creature.js';
import {
  eloDelta,
  eloExpected,
  leagueBattleCreature,
  leagueCreature,
  leagueDivision,
} from './league.js';

describe('leagueCreature', () => {
  it('ramène toute créature au niveau 40, sans toucher au reste', () => {
    const points = { hp: 3, atk: 1, spd: 0, def: 2 };
    const low = {
      speciesId: 'flamorce',
      xp: 0,
      trainingPoints: points,
      metrics: EMPTY_RUN_METRICS,
    };
    const high = { ...low, xp: 5_000_000 };
    expect(creatureLevel(leagueCreature(low))).toBe(40);
    expect(creatureLevel(leagueCreature(high))).toBe(40);
    expect(leagueCreature(low).trainingPoints).toEqual(points);
    expect(low.xp).toBe(0);
  });
});

describe('classement Elo', () => {
  it('attend 50 % à niveau égal et plus contre un joueur moins bien classé', () => {
    expect(eloExpected(1000, 1000)).toBeCloseTo(0.5);
    expect(eloExpected(1200, 1000)).toBeGreaterThan(0.7);
  });

  it('donne 16 points à niveau égal, moins contre plus faible, au moins 1', () => {
    expect(eloDelta(1000, 1000, true)).toBe(16);
    expect(eloDelta(1000, 1000, false)).toBe(-16);
    expect(eloDelta(1400, 1000, true)).toBeLessThan(8);
    expect(eloDelta(2400, 1000, true)).toBe(1);
    expect(eloDelta(1000, 2400, false)).toBe(-1);
  });

  it('classe par divisions', () => {
    expect(leagueDivision(1000).id).toBe('bronze');
    expect(leagueDivision(1100).id).toBe('silver');
    expect(leagueDivision(1700).id).toBe('master');
  });
});

describe('leagueBattleCreature (règles v6)', () => {
  const state = (
    speciesId: string,
    xp: number,
    trainingPoints = { hp: 0, atk: 0, spd: 0, def: 0 },
  ) => ({
    speciesId,
    xp,
    trainingPoints,
    metrics: EMPTY_RUN_METRICS,
  });
  const total = (stats: { hp: number; atk: number; spd: number; def: number }) =>
    stats.hp + stats.atk + stats.spd + stats.def;

  it('ne donne aucun avantage au stade d’évolution ni aux km courus', () => {
    // Débutant : forme de base, sans entraînement. Marathonien : stade final, très entraîné.
    const beginner = leagueBattleCreature('a', state('flamorce', 0));
    const veteran = leagueBattleCreature(
      'b',
      state('salamagma', 5_000_000, { hp: 40, atk: 40, spd: 40, def: 40 }),
    );
    // Même total, à l’arrondi de chaque stat près.
    expect(Math.abs(total(beginner.stats) - total(veteran.stats))).toBeLessThanOrEqual(2);
    expect(beginner.level).toBe(40);
    expect(beginner.moves).toEqual(veteran.moves);
    expect(beginner.moves).toHaveLength(4);
  });

  it('garde le profil d’entraînement de la créature, sur un budget fixe', () => {
    const sprinter = leagueBattleCreature(
      'a',
      state('flamorce', 0, { hp: 0, atk: 0, spd: 30, def: 0 }),
    );
    const plain = leagueBattleCreature('b', state('flamorce', 0));
    expect(sprinter.stats.spd).toBeGreaterThan(plain.stats.spd);
    expect(Math.abs(total(sprinter.stats) - total(plain.stats))).toBeLessThanOrEqual(2);
  });
});
