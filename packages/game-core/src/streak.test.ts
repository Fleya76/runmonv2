import { describe, expect, it } from 'vitest';
import { runsThisWeek, streakState, streakWeeks, weekIndex } from './streak.js';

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

describe('semaine de repos (ADR 0035)', () => {
  /** Deux sorties pendant la semaine qui commence `weeksAgo` semaines avant celle-ci. */
  const activeWeek = (weeksAgo: number) => [
    monday - weeksAgo * 7 * day,
    monday - weeksAgo * 7 * day + day,
  ];

  it('en gagne une après 4 semaines actives, une au plus en réserve', () => {
    const four = [4, 3, 2, 1].flatMap(activeWeek);
    expect(streakState(four, now)).toEqual({ weeks: 4, restWeeks: 1, restWeekUsed: false });
    const eight = [8, 7, 6, 5, 4, 3, 2, 1].flatMap(activeWeek);
    expect(streakState(eight, now)).toEqual({ weeks: 8, restWeeks: 1, restWeekUsed: false });
    expect(streakState([3, 2, 1].flatMap(activeWeek), now).restWeeks).toBe(0);
  });

  it('protège une semaine manquée sans la compter, puis la série reprend', () => {
    // 4 semaines actives, une semaine sans sortie, puis la semaine passée active.
    const runs = [6, 5, 4, 3, 1].flatMap(activeWeek);
    expect(streakState(runs, now)).toEqual({ weeks: 5, restWeeks: 0, restWeekUsed: false });
    // La semaine qui vient de finir était protégée : le jeu l'annonce cette semaine.
    expect(streakState([5, 4, 3, 2].flatMap(activeWeek), now)).toEqual({
      weeks: 4,
      restWeeks: 0,
      restWeekUsed: true,
    });
  });

  it('ne protège qu’une semaine : la deuxième d’affilée casse la série', () => {
    const runs = [6, 5, 4, 3].flatMap(activeWeek);
    expect(streakState(runs, now)).toEqual({ weeks: 0, restWeeks: 0, restWeekUsed: false });
  });

  it('ne donne rien pour la semaine en cours tant qu’elle n’est pas finie', () => {
    const runs = [...[3, 2, 1].flatMap(activeWeek), monday, monday + day];
    expect(streakState(runs, now)).toEqual({ weeks: 4, restWeeks: 0, restWeekUsed: false });
  });
});

describe('runsThisWeek', () => {
  it('compte les sorties depuis lundi (UTC), pas celles de la semaine passée', () => {
    // Dimanche 23 h UTC : semaine passée.
    const sunday = Date.UTC(2026, 10, 8, 23);
    expect(runsThisWeek([monday, monday + day, sunday, monday - 7 * day], now)).toBe(2);
  });

  it('vaut 0 sans sortie', () => {
    expect(runsThisWeek([], now)).toBe(0);
  });
});
