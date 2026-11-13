import { describe, expect, it } from 'vitest';
import { createRng, seedFromString } from './rng.js';

describe('createRng', () => {
  it('redonne la même suite pour la même graine', () => {
    const a = createRng(42);
    const b = createRng(42);
    const draws = Array.from({ length: 20 }, () => [a.next(), b.next()]);
    for (const [x, y] of draws) expect(x).toBe(y);
  });

  it('reprend la suite à partir de son état', () => {
    const rng = createRng(42);
    rng.next();
    rng.next();
    const resumed = createRng(rng.state());
    expect(resumed.next()).toBe(rng.next());
    expect(resumed.next()).toBe(rng.next());
  });

  it('donne des suites différentes pour des graines différentes', () => {
    expect(createRng(1).next()).not.toBe(createRng(2).next());
  });

  it('reste dans [0, 1) et répartit uniformément', () => {
    const rng = createRng(7);
    let sum = 0;
    for (let i = 0; i < 10_000; i += 1) {
      const value = rng.next();
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
      sum += value;
    }
    expect(sum / 10_000).toBeCloseTo(0.5, 1);
  });

  it('respecte les poids d’un tirage pondéré', () => {
    const rng = createRng(3);
    const counts = { a: 0, b: 0, c: 0 };
    const items = ['a', 'b', 'c'] as const;
    const weights = { a: 1, b: 0.5, c: 0 };
    for (let i = 0; i < 9_000; i += 1) {
      const item = rng.weighted(items, (x) => weights[x]);
      if (item) counts[item] += 1;
    }
    expect(counts.c).toBe(0);
    expect(counts.a / counts.b).toBeCloseTo(2, 0);
    expect(rng.weighted([], () => 1)).toBeUndefined();
    expect(rng.weighted(['x'], () => 0)).toBeUndefined();
  });
});

describe('seedFromString', () => {
  it('est stable et dispersée', () => {
    expect(seedFromString('activité-1')).toBe(seedFromString('activité-1'));
    expect(seedFromString('activité-1')).not.toBe(seedFromString('activité-2'));
  });
});
