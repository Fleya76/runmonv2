import { RULES } from '@runmon/game-core';
import { describe, expect, it } from 'vitest';
import {
  creditableDays,
  stepsCreditFor,
  stepsCreditKey,
  stepsKeyPrefix,
  stepsOfDay,
} from './steps-credit.js';

const HOUR = 3600 * 1000;
const DAY = 24 * HOUR;
const today = Date.UTC(2026, 10, 18);
const day = today / DAY;

describe('creditableDays', () => {
  it('donne la veille puis le jour UTC courant', () => {
    expect(creditableDays(today + 10 * HOUR)).toEqual([day - 1, day]);
    expect(creditableDays(today)).toEqual([day - 1, day]);
  });
});

describe('stepsOfDay', () => {
  const hours = [
    { hourStartMs: today - HOUR, count: 900 },
    { hourStartMs: today + 7 * HOUR, count: 1_000 },
    { hourStartMs: today + 8 * HOUR, count: 5_000 },
  ];

  it('ne compte que les heures du jour, hors sorties', () => {
    const run = {
      startedAt: today + 8 * HOUR + 10 * 60_000,
      endedAt: today + 8 * HOUR + 50 * 60_000,
    };
    expect(stepsOfDay(day, hours, [run])).toEqual({ day, steps: 1_000 });
    expect(stepsOfDay(day - 1, hours, [run])).toEqual({ day: day - 1, steps: 900 });
  });

  it('écarte aussi l’heure d’une sortie commencée la veille', () => {
    const night = { startedAt: today - 30 * 60_000, endedAt: today + 7 * HOUR + 5 * 60_000 };
    expect(stepsOfDay(day, hours, [night]).steps).toBe(5_000);
  });
});

describe('stepsCreditFor', () => {
  it('demande la différence avec l’XP déjà accordée, dans le sous-plafond', () => {
    expect(stepsCreditFor({ day, steps: 5_000 }, 0)).toBe(1_000);
    expect(stepsCreditFor({ day, steps: 5_000 }, 1_000)).toBe(0);
    expect(stepsCreditFor({ day, steps: 100_000 }, 500)).toBe(RULES.steps.dailyXpCap - 500);
  });
});

describe('clés du registre', () => {
  it('changent à chaque crédit d’un même jour et partagent le préfixe du jour', () => {
    expect(stepsCreditKey(day, 0)).not.toBe(stepsCreditKey(day, 300));
    expect(stepsCreditKey(day, 300).startsWith(stepsKeyPrefix(day))).toBe(true);
    // Le jour 2 ne doit pas être pris pour un préfixe du jour 20.
    expect(stepsCreditKey(20, 0).startsWith(stepsKeyPrefix(2))).toBe(false);
  });
});
