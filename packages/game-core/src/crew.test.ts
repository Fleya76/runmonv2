import { describe, expect, it } from 'vitest';
import { raidBossType, raidHp, raidPoints } from './crew.js';
import { ELEMENT_TYPES } from './elements.js';

describe('raid d’équipe', () => {
  it('fait tourner le type du boss chaque semaine', () => {
    const types = Array.from({ length: 10 }, (_, week) => raidBossType(2_960 + week));
    expect(new Set(types).size).toBe(ELEMENT_TYPES.length);
    expect(raidBossType(2_960)).toBe(raidBossType(2_970));
  });

  it('proportionne les PV du boss à la taille de l’équipe', () => {
    expect(raidHp(1)).toBe(100);
    expect(raidHp(5)).toBe(250);
    expect(raidHp(30)).toBe(1_500);
  });

  it('compte 10 points par km et 5 par victoire', () => {
    expect(raidPoints({ distanceM: 12_400, wins: 3 })).toBe(135);
    expect(raidPoints({ distanceM: 900, wins: 0 })).toBe(0);
  });
});
