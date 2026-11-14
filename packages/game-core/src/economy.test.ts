import { describe, expect, it } from 'vitest';
import { fouleesForRun, homeXpGrant } from './economy.js';

describe('fouleesForRun', () => {
  it('donne 10 Foulées par km complet crédité', () => {
    expect(fouleesForRun(999)).toBe(0);
    expect(fouleesForRun(5_400)).toBe(50);
  });
});

describe('homeXpGrant', () => {
  it('plafonne l’XP gagnée sans courir à 3 000 par jour', () => {
    expect(homeXpGrant(600, 0)).toBe(600);
    expect(homeXpGrant(600, 2_700)).toBe(300);
    expect(homeXpGrant(600, 3_000)).toBe(0);
    expect(homeXpGrant(-5, 0)).toBe(0);
  });
});
