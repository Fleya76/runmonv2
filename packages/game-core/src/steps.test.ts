import { describe, expect, it } from 'vitest';
import { RULES } from './rules.js';
import {
  clampHourSteps,
  eligibleSteps,
  isAcceptedStepHour,
  overlapsActivity,
  stepsXpDue,
  stepsXpToGrant,
} from './steps.js';

const HOUR = 3600 * 1000;
const DAY = 24 * HOUR;
/** 2026-11-18 à 10 h 30 UTC. */
const now = Date.UTC(2026, 10, 18, 10, 30);
const today = Date.UTC(2026, 10, 18);

describe('clampHourSteps', () => {
  it('ramène une heure à une valeur plausible', () => {
    expect(clampHourSteps(800)).toBe(800);
    expect(clampHourSteps(50_000)).toBe(RULES.steps.maxPerHour);
    expect(clampHourSteps(-3)).toBe(0);
    expect(clampHourSteps(12.9)).toBe(12);
    expect(clampHourSteps(Number.NaN)).toBe(0);
  });
});

describe('isAcceptedStepHour', () => {
  it('accepte les heures pile du jour et de la veille', () => {
    expect(isAcceptedStepHour(today, now)).toBe(true);
    expect(isAcceptedStepHour(today + 10 * HOUR, now)).toBe(true);
    expect(isAcceptedStepHour(today - DAY, now)).toBe(true);
    expect(isAcceptedStepHour(today - HOUR, now)).toBe(true);
  });

  it('refuse l’avant-veille, le futur et les heures qui ne tombent pas pile', () => {
    expect(isAcceptedStepHour(today - DAY - HOUR, now)).toBe(false);
    expect(isAcceptedStepHour(today + 11 * HOUR, now)).toBe(false);
    expect(isAcceptedStepHour(today + 30 * 60 * 1000, now)).toBe(false);
  });
});

describe('overlapsActivity', () => {
  const run = {
    startedAt: today + 8 * HOUR + 45 * 60 * 1000,
    endedAt: today + 9 * HOUR + 10 * 60 * 1000,
  };

  it('écarte toute heure touchée par une sortie', () => {
    expect(overlapsActivity(today + 8 * HOUR, [run])).toBe(true);
    expect(overlapsActivity(today + 9 * HOUR, [run])).toBe(true);
  });

  it('garde les heures voisines, bornes exclues', () => {
    expect(overlapsActivity(today + 7 * HOUR, [run])).toBe(false);
    expect(overlapsActivity(today + 10 * HOUR, [run])).toBe(false);
    const exact = { startedAt: today + 9 * HOUR, endedAt: today + 10 * HOUR };
    expect(overlapsActivity(today + 8 * HOUR, [exact])).toBe(false);
    expect(overlapsActivity(today + 10 * HOUR, [exact])).toBe(false);
  });
});

describe('eligibleSteps', () => {
  it('additionne les heures sans sortie, chacune plafonnée', () => {
    const hours = [
      { hourStartMs: today + 7 * HOUR, count: 1_000 },
      { hourStartMs: today + 8 * HOUR, count: 6_000 },
      { hourStartMs: today + 9 * HOUR, count: 40_000 },
    ];
    const run = { startedAt: today + 8 * HOUR, endedAt: today + 8 * HOUR + 30 * 60 * 1000 };
    expect(eligibleSteps(hours, [run])).toBe(1_000 + RULES.steps.maxPerHour);
    expect(eligibleSteps([], [])).toBe(0);
  });
});

describe('stepsXpDue', () => {
  it('convertit les pas en XP, dans la limite du sous-plafond', () => {
    expect(stepsXpDue(0)).toBe(0);
    expect(stepsXpDue(4)).toBe(0);
    expect(stepsXpDue(5_000)).toBe(1_000);
    expect(stepsXpDue(10_000)).toBe(RULES.steps.dailyXpCap);
    expect(stepsXpDue(50_000)).toBe(RULES.steps.dailyXpCap);
    expect(stepsXpDue(-10)).toBe(0);
  });

  it('reste sous le plafond « Partout »', () => {
    expect(RULES.steps.dailyXpCap).toBeLessThanOrEqual(RULES.homeXp.dailyCap);
  });
});

describe('stepsXpToGrant', () => {
  it('ne donne que la différence avec l’XP déjà accordée', () => {
    expect(stepsXpToGrant(5_000, 0)).toBe(1_000);
    expect(stepsXpToGrant(5_000, 600)).toBe(400);
    expect(stepsXpToGrant(5_000, 1_000)).toBe(0);
  });

  it('ne reprend jamais d’XP quand des pas sortent du compte', () => {
    expect(stepsXpToGrant(1_000, 1_000)).toBe(0);
  });
});
