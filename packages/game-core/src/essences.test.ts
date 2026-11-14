import { describe, expect, it } from 'vitest';
import { essencesForRun, evolutionEssenceCost } from './essences.js';

describe('essencesForRun', () => {
  it('donne 5 Essences par km complet crédité, pour chaque type activé', () => {
    expect(essencesForRun(['water', 'dark'], 8_400)).toEqual({ water: 40, dark: 40 });
    expect(essencesForRun(['normal'], 1_000)).toEqual({ normal: 5 });
  });

  it('ne donne rien sous 1 km crédité (plafond quotidien atteint compris)', () => {
    expect(essencesForRun(['water'], 999)).toEqual({});
    expect(essencesForRun(['water'], 0)).toEqual({});
  });
});

describe('evolutionEssenceCost', () => {
  it('coûte 40 Essences du type par stade, rien au stade final', () => {
    expect(evolutionEssenceCost('gouttard')).toEqual({ type: 'water', amount: 40 });
    expect(evolutionEssenceCost('rainefoulee')).toEqual({ type: 'water', amount: 80 });
    expect(evolutionEssenceCost('crapaulan')).toBeNull();
  });
});
