import { describe, expect, it } from 'vitest';
import { streakWeeks, weekIndex } from './streak.js';

const day = 24 * 3600 * 1000;
// Mercredi 11 novembre 2026, 12 h UTC.
const now = Date.UTC(2026, 10, 11, 12);
const monday = Date.UTC(2026, 10, 9, 8);

describe('streakWeeks (specs 6.4)', () => {
  it('commence les semaines le lundi', () => {
    expect(weekIndex(monday)).toBe(weekIndex(now));
    expect(weekIndex(monday - day)).toBe(weekIndex(now) - 1);
  });

  it('compte les semaines consécutives à 2 sorties ou plus', () => {
    const runs = [
      monday,
      monday + day,
      monday - 7 * day,
      monday - 6 * day,
      monday - 14 * day,
      monday - 13 * day,
    ];
    expect(streakWeeks(runs, now)).toBe(3);
  });

  it('ne casse pas la série pendant la semaine en cours', () => {
    const runs = [monday, monday - 7 * day, monday - 6 * day];
    expect(streakWeeks(runs, now)).toBe(1);
  });

  it('s’arrête à la première semaine inactive', () => {
    const runs = [monday, monday + day, monday - 14 * day, monday - 13 * day];
    expect(streakWeeks(runs, now)).toBe(1);
    expect(streakWeeks([], now)).toBe(0);
  });
});
