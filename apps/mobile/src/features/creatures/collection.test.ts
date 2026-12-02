import { describe, expect, it } from 'vitest';
import { filterByType, showTypeFilters, sortCreatures, typesIn } from './collection';

const creature = (speciesId: string, level: number, capturedAt: string) => ({
  speciesId,
  level,
  capturedAt,
});

// Flamorce (feu, commun), Aquajet (eau, commun), Tritonnet (eau, rare).
const list = [
  creature('flamorce', 12, '2026-11-01T10:00:00.000Z'),
  creature('aquajet', 20, '2026-10-01T10:00:00.000Z'),
  creature('tritonnet', 5, '2026-11-10T10:00:00.000Z'),
];

describe('collection', () => {
  it('trie par niveau, rareté ou capture récente', () => {
    expect(sortCreatures(list, 'level').map((c) => c.speciesId)).toEqual([
      'aquajet',
      'flamorce',
      'tritonnet',
    ]);
    expect(sortCreatures(list, 'rarity')[0]?.speciesId).toBe('tritonnet');
    expect(sortCreatures(list, 'recent').map((c) => c.speciesId)).toEqual([
      'tritonnet',
      'flamorce',
      'aquajet',
    ]);
  });

  it('ne modifie pas la liste d’origine', () => {
    sortCreatures(list, 'level');
    expect(list[0]?.speciesId).toBe('flamorce');
  });

  it('propose seulement les types présents, dans l’ordre du catalogue', () => {
    expect(typesIn(list)).toEqual(['water', 'fire']);
  });

  it('filtre par type, ou rend tout sans filtre', () => {
    expect(filterByType(list, 'water').map((c) => c.speciesId)).toEqual(['aquajet', 'tritonnet']);
    expect(filterByType(list, null)).toHaveLength(3);
  });
});

describe('showTypeFilters', () => {
  it('ne montre les filtres que pour une réserve longue et variée', () => {
    expect(showTypeFilters(9, 4, null)).toBe(false);
    expect(showTypeFilters(10, 1, null)).toBe(false);
    expect(showTypeFilters(10, 2, null)).toBe(true);
  });

  it('garde un filtre actif retirable, même si la réserve a fondu', () => {
    expect(showTypeFilters(2, 1, 'fire')).toBe(true);
  });
});
