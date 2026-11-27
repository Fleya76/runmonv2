import { findSpecies, SPECIES } from '@runmon/game-core';
import { describe, expect, it } from 'vitest';
import {
  bestiaryCounts,
  bestiaryEntries,
  evolutionLine,
  speciesNumber,
  whereToFind,
} from './bestiary';

// Flamorce et Pyrandre capturées ; Tritonnet (eau) seulement vue.
const progress = {
  seen: ['flamorce', 'pyrandre', 'tritonnet'],
  caught: ['flamorce', 'pyrandre'],
};

describe('Bestiaire', () => {
  it('liste tout le catalogue, numéroté, avec l’état de chaque espèce', () => {
    const entries = bestiaryEntries(progress, { type: null, filter: 'all' });
    expect(entries).toHaveLength(SPECIES.length);
    expect(entries[0]).toMatchObject({ number: '#001', status: 'caught' });
    expect(entries.find((e) => e.species.id === 'tritonnet')?.status).toBe('seen');
    expect(entries.find((e) => e.species.id === 'salamagma')?.status).toBe('unknown');
  });

  it('filtre par état et par type', () => {
    const caught = bestiaryEntries(progress, { type: null, filter: 'caught' });
    expect(caught.map((e) => e.species.id)).toEqual(['flamorce', 'pyrandre']);
    const missing = bestiaryEntries(progress, { type: null, filter: 'missing' });
    expect(missing).toHaveLength(SPECIES.length - 2);
    const water = bestiaryEntries(progress, { type: 'water', filter: 'all' });
    expect(water.every((e) => e.species.type === 'water')).toBe(true);
    expect(bestiaryEntries(progress, { type: 'water', filter: 'caught' })).toEqual([]);
  });

  it('compte sur le catalogue de l’application seulement', () => {
    expect(bestiaryCounts({ ...progress, seen: [...progress.seen, 'espece-future'] })).toEqual({
      seen: 3,
      caught: 2,
      total: SPECIES.length,
    });
  });

  it('indique où trouver une espèce, sans dévoiler une forme précédente inconnue', () => {
    const find = (id: string) => {
      const species = findSpecies(id);
      if (!species) throw new Error(id);
      return whereToFind(species, progress);
    };
    expect(find('tritonnet')).toBe('Pluie, près d’une mare ou d’un étang');
    expect(find('flamorce')).toBe('Starter : proposé à l’inscription.');
    expect(find('salamagma')).toMatch(/^En faisant évoluer Pyrandre \(niveau \d+\)\.$/);
    expect(find('castorage')).toMatch(/^En faisant évoluer une autre espèce/);
    expect(find('gueparace')).toBe('Quête : Battre son record personnel sur 5 km');
  });

  it('donne la ligne évolutive complète', () => {
    expect(evolutionLine('pyrandre').map((s) => s.id)).toEqual([
      'flamorce',
      'pyrandre',
      'salamagma',
    ]);
    expect(evolutionLine('espece-future')).toEqual([]);
  });

  it('numérote une espèce inconnue de l’application', () => {
    expect(speciesNumber('pyrandre')).toBe('#002');
    expect(speciesNumber('espece-future')).toBe('#???');
  });
});
