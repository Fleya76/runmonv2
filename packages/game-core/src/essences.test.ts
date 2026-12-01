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
    expect(essencesForRun(['water'], 999, 'fire')).toEqual({});
  });

  it('ajoute 1 Essence par km du type de la créature active (affinité, règles v6)', () => {
    // Un starter Feu sous la pluie d'hiver : jamais bloqué sans chaleur.
    expect(essencesForRun(['water'], 8_400, 'fire')).toEqual({ water: 40, fire: 8 });
    expect(essencesForRun(['water'], 8_400, 'water')).toEqual({ water: 48 });
  });
});

describe('evolutionEssenceCost', () => {
  it('coûte 40 Essences du type par stade, rien au stade final', () => {
    expect(evolutionEssenceCost('gouttard')).toEqual({ type: 'water', amount: 40 });
    expect(evolutionEssenceCost('rainefoulee')).toEqual({ type: 'water', amount: 80 });
    expect(evolutionEssenceCost('crapaulan')).toBeNull();
  });
});
