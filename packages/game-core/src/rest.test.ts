import { describe, expect, it } from 'vitest';
import { restBonusXp, restDays } from './rest.js';

const DAY = 24 * 3600 * 1000;
const monday9h = Date.UTC(2026, 10, 9, 9);

describe('restDays', () => {
  it('compte les jours complets sans sortie, 2 au plus', () => {
    expect(restDays(monday9h, monday9h + 3 * 3600 * 1000)).toBe(0);
    expect(restDays(monday9h, monday9h + DAY)).toBe(0);
    expect(restDays(monday9h, monday9h + 2 * DAY)).toBe(1);
    expect(restDays(monday9h, monday9h + 3 * DAY)).toBe(2);
    expect(restDays(monday9h, monday9h + 10 * DAY)).toBe(2);
  });

  it('donne le bonus maximal sans sortie récente connue', () => {
    expect(restDays(null, monday9h)).toBe(2);
  });
});

describe('restBonusXp', () => {
  it('ajoute 15 % de l’XP créditée par jour de repos', () => {
    expect(restBonusXp(10_000, 0)).toBe(0);
    expect(restBonusXp(10_000, 1)).toBe(1_500);
    expect(restBonusXp(10_000, 2)).toBe(3_000);
  });
});
