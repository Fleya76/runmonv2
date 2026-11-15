import { describe, expect, it } from 'vitest';
import {
  legendaryQuestDone,
  legendaryQuestPoints,
  seasonEndMs,
  seasonIndex,
  seasonLegendary,
  seasonReward,
  seasonSoftReset,
  seasonStartMs,
} from './season.js';

const WEEK = 7 * 24 * 3600 * 1000;

describe('calendrier des saisons', () => {
  it('découpe le temps en blocs de 8 semaines, du lundi', () => {
    const now = Date.UTC(2026, 10, 15, 12);
    const season = seasonIndex(now);
    expect(seasonStartMs(season)).toBeLessThanOrEqual(now);
    expect(seasonEndMs(season)).toBeGreaterThan(now);
    expect(seasonEndMs(season) - seasonStartMs(season)).toBe(8 * WEEK);
    expect(new Date(seasonStartMs(season)).getUTCDay()).toBe(1);
    expect(seasonIndex(seasonEndMs(season))).toBe(season + 1);
    expect(seasonIndex(seasonEndMs(season) - 1)).toBe(season);
  });
});

describe('fin de saison', () => {
  it('garde la moitié de l’écart au classement de départ', () => {
    expect(seasonSoftReset(1_000)).toBe(1_000);
    expect(seasonSoftReset(1_600)).toBe(1_300);
    expect(seasonSoftReset(800)).toBe(900);
  });

  it('récompense selon la division atteinte', () => {
    expect(seasonReward(1_000)).toMatchObject({ division: { id: 'bronze' }, foulees: 100 });
    expect(seasonReward(1_650)).toMatchObject({ division: { id: 'master' }, foulees: 1_200 });
  });
});

describe('légendaire de la saison', () => {
  it('fait tourner les dix légendaires', () => {
    const ids = Array.from({ length: 10 }, (_, season) => seasonLegendary(370 + season).id);
    expect(new Set(ids).size).toBe(10);
    expect(seasonLegendary(370).rarity).toBe('legendary');
    expect(seasonLegendary(370).id).toBe(seasonLegendary(380).id);
  });

  it('s’obtient en courant, en combattant, ou les deux', () => {
    expect(legendaryQuestPoints({ distanceM: 150_400, wins: 0 })).toBe(150);
    expect(legendaryQuestPoints({ distanceM: 0, wins: 75 })).toBe(150);
    expect(legendaryQuestPoints({ distanceM: 60_000, wins: 20 })).toBe(100);
    expect(legendaryQuestDone(149)).toBe(false);
    expect(legendaryQuestDone(150)).toBe(true);
  });
});
