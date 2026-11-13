import { describe, expect, it } from 'vitest';
import { ELEMENT_TYPES } from './elements.js';
import {
  baseStatsFor,
  findSpecies,
  RARITIES,
  SPECIES,
  speciesIdFromName,
  STARTER_IDS,
} from './species.js';
import { sumStats } from './stats.js';

describe('catalogue (Bestiaire)', () => {
  it('contient 89 formes : 9 de starters et 80 sauvages', () => {
    expect(SPECIES).toHaveLength(89);
    expect(SPECIES.filter((s) => s.starter)).toHaveLength(9);
    expect(SPECIES.filter((s) => !s.starter)).toHaveLength(80);
  });

  it('a des identifiants uniques et sans accents', () => {
    const ids = SPECIES.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9-]+$/);
    expect(speciesIdFromName('Hérissylve')).toBe('herissylve');
  });

  it('propose les trois starters historiques', () => {
    expect(STARTER_IDS).toEqual(SPECIES.filter((s) => s.starter && s.stage === 1).map((s) => s.id));
  });

  it('a, pour chaque type sauvage, une ligne de chaque rareté', () => {
    for (const type of ELEMENT_TYPES) {
      for (const rarity of RARITIES) {
        const bases = SPECIES.filter(
          (s) => !s.starter && s.type === type && s.rarity === rarity && s.stage === 1,
        );
        expect(bases, `${type} ${rarity}`).toHaveLength(1);
      }
    }
  });

  it('respecte les stades : 3 pour commun, 2 pour rare et épique, 1 pour légendaire', () => {
    const stages = { common: 3, rare: 2, epic: 2, legendary: 1 } as const;
    for (const base of SPECIES.filter((s) => s.stage === 1)) {
      const line = SPECIES.filter((s) => s.lineId === base.id);
      expect(line, base.name).toHaveLength(stages[base.rarity]);
    }
  });

  it('chaîne les évolutions vers des espèces existantes de la même ligne', () => {
    for (const species of SPECIES) {
      if (species.evolvesTo === null) {
        expect(species.evolveLevel).toBeNull();
        continue;
      }
      const next = findSpecies(species.evolvesTo);
      expect(next?.lineId).toBe(species.lineId);
      expect(next?.stage).toBe(species.stage + 1);
      expect(species.evolveLevel).toBeGreaterThan(1);
      expect(species.evolveCondition?.min).toBeGreaterThan(0);
    }
    expect(findSpecies('gouttard')?.evolveLevel).toBe(16);
    expect(findSpecies('rainefoulee')?.evolveLevel).toBe(36);
    expect(findSpecies('tritonnet')?.evolveLevel).toBe(30);
  });

  it('donne les totaux de base de la rareté au premier stade (specs 3.3)', () => {
    const totals = { common: 300, rare: 330, epic: 360, legendary: 400 } as const;
    for (const species of SPECIES.filter((s) => s.stage === 1)) {
      expect(sumStats(species.baseStats), species.name).toBe(totals[species.rarity]);
    }
  });

  it('fait de la stat forte la plus haute de l’espèce', () => {
    for (const species of SPECIES) {
      const strong = species.baseStats[species.strongStat];
      for (const value of Object.values(species.baseStats))
        expect(strong).toBeGreaterThanOrEqual(value);
    }
    expect(baseStatsFor(300, 'atk')).toEqual({ hp: 69, atk: 93, spd: 69, def: 69 });
  });

  it('reprend la répartition des stats fortes du Bestiaire (12 PV, 12 VIT, 12 ATQ, 7 DEF)', () => {
    const lines = SPECIES.filter((s) => s.stage === 1);
    const count = (stat: string) => lines.filter((s) => s.strongStat === stat).length;
    expect({ hp: count('hp'), spd: count('spd'), atk: count('atk'), def: count('def') }).toEqual({
      hp: 12,
      spd: 12,
      atk: 12,
      def: 7,
    });
  });

  it('ne fait apparaître au hasard ni légendaire ni starter', () => {
    for (const species of SPECIES) {
      if (species.rarity === 'legendary' || species.starter || species.stage > 1) {
        expect(species.spawn, species.name).toBeNull();
      } else {
        expect(species.spawn?.category, species.name).toBe(species.type);
      }
    }
    for (const legendary of SPECIES.filter((s) => s.rarity === 'legendary')) {
      expect(legendary.quest).toBeTruthy();
    }
  });
});
