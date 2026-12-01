import { describe, expect, it } from 'vitest';
import { arenaFor, MOUNTAIN_ELEVATION_M } from './arena.js';

describe('arenaFor', () => {
  it('choisit la montagne au-delà du dénivelé, quel que soit le milieu', () => {
    expect(arenaFor({ terrain: ['urban'], elevationGainM: MOUNTAIN_ELEVATION_M })).toBe('mountain');
  });

  it('préfère les bois, puis l’eau, puis la ville', () => {
    expect(arenaFor({ terrain: ['urban', 'river', 'park'], elevationGainM: 0 })).toBe('forest');
    expect(arenaFor({ terrain: ['urban', 'river'], elevationGainM: 0 })).toBe('shore');
    expect(arenaFor({ terrain: ['periurban'], elevationGainM: 0 })).toBe('city');
  });

  it('se rabat sur la route sans milieu reconnu', () => {
    expect(arenaFor({ terrain: [], elevationGainM: 50 })).toBe('route');
    expect(arenaFor({ terrain: ['rural', 'dirt'], elevationGainM: 0 })).toBe('route');
  });
});
