import { describe, expect, it } from 'vitest';
import { overpassQuery, terrainFromOsm } from './terrain.provider.js';

const element = (tags: Record<string, string>) => ({ type: 'way', id: 1, tags });

describe('terrainFromOsm', () => {
  it('reconnaît forêt, parc, sentier et plans d’eau', () => {
    const body = {
      elements: [
        element({ landuse: 'forest', leaf_type: 'needleleaved' }),
        element({ leisure: 'park' }),
        element({ highway: 'path', surface: 'ground' }),
        element({ natural: 'water', water: 'lake' }),
        element({ natural: 'water' }),
        element({ waterway: 'stream' }),
      ],
    };
    expect(terrainFromOsm(body)).toEqual([
      'forest',
      'conifer',
      'park',
      'trail',
      'pond',
      'lake',
      'river',
      'dirt',
    ]);
  });

  it('distingue ville, campagne et entre-deux', () => {
    const urban = { elements: [element({ landuse: 'residential' })] };
    const rural = { elements: [element({ landuse: 'farmland' }), element({ barrier: 'hedge' })] };
    expect(terrainFromOsm(urban)).toEqual(['urban']);
    expect(terrainFromOsm(rural)).toEqual(['bocage', 'rural']);
    expect(
      terrainFromOsm({ elements: [...urban.elements, element({ landuse: 'meadow' })] }),
    ).toEqual(['periurban']);
  });

  it('reconnaît littoral, sable et garrigue', () => {
    const body = {
      elements: [
        element({ natural: 'coastline' }),
        element({ natural: 'beach' }),
        element({ natural: 'scrub' }),
      ],
    };
    expect(terrainFromOsm(body)).toEqual(['sea', 'sand', 'garrigue']);
  });

  it('un sentier goudronné n’est pas un chemin de terre', () => {
    expect(
      terrainFromOsm({ elements: [element({ highway: 'path', surface: 'asphalt' })] }),
    ).toEqual(['trail']);
  });

  it('ignore une réponse inattendue', () => {
    expect(terrainFromOsm(null)).toEqual([]);
    expect(terrainFromOsm({ remark: 'runtime error' })).toEqual([]);
    expect(terrainFromOsm({ elements: [{ type: 'node', id: 2 }] })).toEqual([]);
  });
});

describe('overpassQuery', () => {
  it('envoie au plus 30 points, arrondis à 4 décimales', () => {
    const route = Array.from({ length: 500 }, (_, index) => ({
      lat: 48.83 + index * 0.00012345,
      lon: 2.3,
    }));
    const query = overpassQuery(route);
    const line = /around:75,([\d.,]+)\)/.exec(query)?.[1] ?? '';
    expect(line.split(',').length).toBe(60);
    expect(line.startsWith('48.8300,2.3000')).toBe(true);
    expect(query).toContain('out tags 400;');
  });
});
