import { describe, expect, it } from 'vitest';
import { RULES } from './rules.js';
import {
  addXp,
  levelForXp,
  levelProgress,
  MAX_TOTAL_XP,
  totalXpForLevel,
  xpToNextLevel,
} from './xp.js';

describe('courbe d’XP (specs 3.2)', () => {
  it('suit 500 × n^1,25', () => {
    expect(xpToNextLevel(1)).toBe(500);
    expect(xpToNextLevel(2)).toBe(Math.round(500 * 2 ** 1.25));
  });

  it.each([
    [5, 6.5],
    [10, 35],
    [20, 178],
    [30, 451],
    [50, 1444],
  ])('atteint le niveau %i vers %f km cumulés', (level, km) => {
    // La table des specs arrondit au kilomètre près.
    expect(Math.abs(totalXpForLevel(level) / 1000 - km)).toBeLessThan(1);
  });

  it('calcule le niveau aux bornes exactes', () => {
    expect(levelForXp(0)).toBe(1);
    expect(levelForXp(499)).toBe(1);
    expect(levelForXp(500)).toBe(2);
    expect(levelProgress(600)).toEqual({ level: 2, xpIntoLevel: 100, xpForNextLevel: 1189 });
  });

  it('plafonne au niveau maximal', () => {
    expect(levelForXp(MAX_TOTAL_XP)).toBe(RULES.maxLevel);
    expect(levelForXp(MAX_TOTAL_XP * 10)).toBe(RULES.maxLevel);
    expect(levelProgress(MAX_TOTAL_XP).xpForNextLevel).toBe(0);
    expect(addXp(MAX_TOTAL_XP - 10, 1_000)).toBe(MAX_TOTAL_XP);
  });

  it('ignore les gains négatifs ou fractionnaires', () => {
    expect(addXp(1_000, -5_000)).toBe(0);
    expect(addXp(0, 10.9)).toBe(10);
  });
});
