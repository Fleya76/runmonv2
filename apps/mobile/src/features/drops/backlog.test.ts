import { SPECIES } from '@runmon/game-core';
import { describe, expect, it } from 'vitest';
import { byRarity } from './backlog';

const ofRarity = (rarity: string) => {
  const species = SPECIES.find((item) => item.rarity === rarity);
  if (!species) throw new Error(`Aucune espèce ${rarity}`);
  return species.id;
};

describe('byRarity', () => {
  it('met la plus rare d’abord, et garde l’ordre à rareté égale', () => {
    const common = ofRarity('common');
    const rare = ofRarity('rare');
    const drops = [
      { id: 'a', speciesId: common },
      { id: 'b', speciesId: rare },
      { id: 'c', speciesId: common },
    ];
    expect(byRarity(drops).map((drop) => drop.id)).toEqual(['b', 'a', 'c']);
  });
});
