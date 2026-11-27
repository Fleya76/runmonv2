import type { TerritoryCell } from '@runmon/contracts';
import { describe, expect, it } from 'vitest';
import {
  LOW_GARRISON,
  showsZoneMarkers,
  zoneMarkerLabel,
  zoneMarkers,
  zoneState,
} from './map-zones';

/** Hexagone grossier centré sur (lat, lon). */
function cell(h3: string, lat: number, lon: number, overrides: Partial<TerritoryCell> = {}) {
  const d = 0.001;
  return {
    h3,
    boundary: [
      { lat: lat + d, lon },
      { lat: lat + d / 2, lon: lon + d },
      { lat: lat - d / 2, lon: lon + d },
      { lat: lat - d, lon },
      { lat: lat - d / 2, lon: lon - d },
      { lat: lat + d / 2, lon: lon - d },
    ],
    owner: 'rival',
    zoneId: '00000000-0000-4000-8000-000000000001',
    shielded: false,
    ally: false,
    crewTag: null,
    defended: true,
    garrison: 100,
    ...overrides,
  } satisfies TerritoryCell;
}

describe('état d’une zone sur la carte', () => {
  it('distingue une zone à combattre d’une zone qui se prend en courant', () => {
    expect(zoneState({ defended: true, garrison: 80 })).toBe('defended');
    expect(zoneState({ defended: false, garrison: 100 })).toBe('open');
    expect(zoneState({ defended: true, garrison: 0 })).toBe('open');
  });
});

describe('pictogrammes des zones', () => {
  it('en pose un seul par zone, sur la cellule la plus centrale', () => {
    const markers = zoneMarkers([
      cell('a', 48.85, 2.35),
      cell('b', 48.852, 2.35),
      cell('c', 48.854, 2.35),
      cell('z', 48.9, 2.4, { zoneId: '00000000-0000-4000-8000-000000000002' }),
    ]);
    expect(markers).toHaveLength(2);
    expect(markers[0]).toMatchObject({ h3: 'b', side: 'rival', state: 'defended' });
    expect(markers[0]?.coordinate.latitude).toBeCloseTo(48.852);
  });

  it('reste sur une cellule de la zone quand celle-ci forme un U', () => {
    // Barycentre au milieu du U, hors de la zone : le pictogramme va sur la cellule la plus proche.
    const markers = zoneMarkers([
      cell('left', 48.85, 2.35),
      cell('bottom', 48.848, 2.352),
      cell('right', 48.85, 2.354),
    ]);
    expect(['left', 'bottom', 'right']).toContain(markers[0]?.h3);
  });

  it('ignore les cellules hors zone', () => {
    expect(zoneMarkers([cell('a', 48.85, 2.35, { zoneId: null })])).toEqual([]);
  });

  it('signale vos zones à protéger, jamais celles des autres', () => {
    const [undefended] = zoneMarkers([cell('a', 48.85, 2.35, { owner: 'mine', defended: false })]);
    const [weak] = zoneMarkers([cell('a', 48.85, 2.35, { owner: 'mine', garrison: LOW_GARRISON })]);
    const [solid] = zoneMarkers([cell('a', 48.85, 2.35, { owner: 'mine', garrison: 31 })]);
    const [rival] = zoneMarkers([cell('a', 48.85, 2.35, { defended: false })]);
    const [ally] = zoneMarkers([cell('a', 48.85, 2.35, { ally: true, garrison: 0 })]);
    expect(undefended).toMatchObject({ side: 'mine', state: 'open', alert: true });
    expect(weak).toMatchObject({ state: 'defended', alert: true });
    expect(solid?.alert).toBe(false);
    expect(rival).toMatchObject({ side: 'rival', state: 'open', alert: false });
    expect(ally).toMatchObject({ side: 'ally', state: 'open', alert: false });
  });

  it('se masquent quand la carte est trop dézoomée', () => {
    expect(showsZoneMarkers({ latitudeDelta: 0.02 })).toBe(true);
    expect(showsZoneMarkers({ latitudeDelta: 0.1 })).toBe(false);
  });

  it('se décrivent aux lecteurs d’écran', () => {
    const [rival] = zoneMarkers([cell('a', 48.85, 2.35, { garrison: 40, shielded: true })]);
    const [mine] = zoneMarkers([cell('a', 48.85, 2.35, { owner: 'mine', defended: false })]);
    expect(rival && zoneMarkerLabel(rival)).toBe(
      'Zone rivale, défendue par une créature, garnison 40 sur 100, protégée par un bouclier',
    );
    expect(mine && zoneMarkerLabel(mine)).toBe(
      'Votre zone, ouverte : elle se prend en courant, sans combat, à renforcer : touchez pour modifier sa défense',
    );
  });
});
