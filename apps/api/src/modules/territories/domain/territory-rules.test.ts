import { validSegments } from '@runmon/game-core';
import { gridDisk, latLngToCell } from 'h3-js';
import { describe, expect, it } from 'vitest';
import { connectedComponents, crossedCells, distanceByCell } from './cells.js';
import { type CellState, planRun, regroupZones, type ZoneState } from './territory-rules.js';

const now = new Date('2026-11-13T12:00:00Z');
const origin = latLngToCell(48.85, 2.35, 9);
const ring = gridDisk(origin, 1).filter((cell) => cell !== origin);

/** Ligne droite vers le nord à 10 km/h, un point toutes les 5 s. */
function track(km: number) {
  const stepM = (10 / 3.6) * 5;
  const points = Math.round((km * 1000) / stepM) + 1;
  return Array.from({ length: points }, (_, i) => ({
    lat: 48.85 + (i * stepM) / 111_195,
    lon: 2.35,
    t: Date.UTC(2026, 10, 13, 8) + i * 5000,
  }));
}

function cell(h3: string, ownerId: string, zoneId: string | null, daysAgo = 1): CellState {
  return { h3, ownerId, zoneId, lastRunAt: new Date(now.getTime() - daysAgo * 86_400_000) };
}

function zone(id: string, overrides: Partial<ZoneState> = {}): ZoneState {
  return {
    id,
    ownerId: 'eve',
    defenderCreatureId: 'guard',
    shieldUntil: null,
    activeCellCount: 4,
    garrison: 100,
    ...overrides,
  };
}

describe('cellules traversées', () => {
  it('attribue chaque mètre valide à une cellule et ne garde que celles à 150 m', () => {
    const segments = validSegments(track(2));
    const totals = distanceByCell(segments);
    const sum = [...totals.values()].reduce((a, b) => a + b, 0);
    const valid = segments.reduce((a, s) => a + s.distanceM, 0);
    expect(sum).toBeCloseTo(valid, 3);
    const crossed = crossedCells(segments);
    expect(crossed.length).toBeGreaterThan(3);
    for (const h3 of crossed) expect(totals.get(h3)).toBeGreaterThanOrEqual(150);
  });

  it('ne capture rien sans parcourir 150 m dans une cellule', () => {
    expect(crossedCells(validSegments(track(0.1)))).toEqual([]);
  });

  it('regroupe les cellules voisines, du plus grand groupe au plus petit', () => {
    const far = latLngToCell(48.95, 2.35, 9);
    const groups = connectedComponents([origin, ...ring.slice(0, 2), far]);
    expect(groups.map((group) => group.length)).toEqual([3, 1]);
    expect(groups[1]).toEqual([far]);
  });
});

describe('planRun (specs 5.2)', () => {
  const crossedEnemy = ring.slice(0, 2);
  const enemyCells = new Map(
    [origin, ...ring.slice(0, 3)].map((h3) => [h3, cell(h3, 'eve', 'z1')] as const),
  );

  function plan(zones: Map<string, ZoneState>, crossed = crossedEnemy, recent = new Set<string>()) {
    return planRun({
      runnerId: 'ada',
      crossed,
      cells: enemyCells,
      zones,
      recentSiegeZoneIds: recent,
      now,
    });
  }

  it('capture le neutre, entretient le sien, et reprend une cellule délaissée', () => {
    const free = ring[5] ?? '';
    const mine = ring[4] ?? '';
    const stale = ring[3] ?? '';
    const result = planRun({
      runnerId: 'ada',
      crossed: [free, mine, stale],
      cells: new Map([
        [mine, cell(mine, 'ada', 'z9')],
        [stale, cell(stale, 'eve', 'z1', 31)],
      ]),
      zones: new Map(),
      recentSiegeZoneIds: new Set(),
      now,
    });
    expect(result).toEqual({ claim: [free, stale], refresh: [mine], take: [], sieges: [] });
  });

  it('déclenche un siège à partir de 30 % d’une zone défendue', () => {
    expect(plan(new Map([['z1', zone('z1')]])).sieges).toEqual([
      { zoneId: 'z1', defenderId: 'eve', cells: crossedEnemy },
    ]);
    // 2 cellules sur 10 : 20 %, sous le seuil.
    expect(plan(new Map([['z1', zone('z1', { activeCellCount: 10 })]])).sieges).toEqual([]);
  });

  it('prend sans combat les cellules d’une zone non défendue', () => {
    const result = plan(new Map([['z1', zone('z1', { defenderCreatureId: null })]]));
    expect(result.take).toEqual([{ zoneId: 'z1', ownerId: 'eve', cells: crossedEnemy }]);
    expect(result.sieges).toEqual([]);
  });

  it('prend sans combat une zone défendue dont la garnison est tombée (ADR 0017)', () => {
    const fallen = plan(new Map([['z1', zone('z1', { garrison: 0 })]]));
    expect(fallen.take).toEqual([{ zoneId: 'z1', ownerId: 'eve', cells: crossedEnemy }]);
    expect(fallen.sieges).toEqual([]);
    // Une garnison entamée mais debout : le siège reste nécessaire.
    expect(plan(new Map([['z1', zone('z1', { garrison: 10 })]])).sieges).toHaveLength(1);
  });

  it('ne touche pas aux cellules d’un allié (ADR 0019)', () => {
    const allied = planRun({
      runnerId: 'ada',
      crossed: crossedEnemy,
      cells: new Map(crossedEnemy.map((h3) => [h3, cell(h3, 'eve', 'z1')])),
      zones: new Map([['z1', zone('z1')]]),
      recentSiegeZoneIds: new Set(),
      allyIds: new Set(['ada', 'eve']),
      now,
    });
    expect(allied).toEqual({ claim: [], refresh: [], take: [], sieges: [] });
  });

  it('respecte le bouclier et la limite d’un siège par 24 h', () => {
    const shielded = zone('z1', { shieldUntil: new Date(now.getTime() + 3_600_000) });
    expect(plan(new Map([['z1', shielded]])).sieges).toEqual([]);
    expect(plan(new Map([['z1', zone('z1')]]), crossedEnemy, new Set(['z1'])).sieges).toEqual([]);
  });
});

describe('regroupZones', () => {
  const [a, b, c] = ring;

  it('fusionne deux zones reliées par une nouvelle cellule, la plus grande garde son nom', () => {
    // origin relie toutes les cellules de l'anneau.
    const result = regroupZones(
      [
        { h3: a ?? '', zoneId: 'z-old' },
        { h3: b ?? '', zoneId: 'z-new' },
        { h3: c ?? '', zoneId: 'z-new' },
        { h3: origin, zoneId: null },
      ],
      ['z-old', 'z-new'],
    );
    expect(result.keep).toHaveLength(1);
    expect(result.keep[0]?.zoneId).toBe('z-new');
    expect(result.keep[0]?.cells).toHaveLength(4);
    expect(result.remove).toEqual(['z-old']);
    expect(result.create).toEqual([]);
  });

  it('scinde une zone coupée en deux : le reste hérite du défenseur', () => {
    const far = latLngToCell(48.95, 2.35, 9);
    const result = regroupZones(
      [
        { h3: origin, zoneId: 'z1' },
        { h3: a ?? '', zoneId: 'z1' },
        { h3: far, zoneId: 'z1' },
      ],
      ['z1'],
    );
    expect(result.keep).toEqual([{ zoneId: 'z1', cells: [origin, a ?? ''].sort() }]);
    expect(result.create).toEqual([{ inheritFrom: 'z1', cells: [far] }]);
    expect(result.remove).toEqual([]);
  });

  it('crée une zone nouvelle pour des cellules sans zone', () => {
    expect(regroupZones([{ h3: origin, zoneId: null }], [])).toEqual({
      keep: [],
      create: [{ inheritFrom: null, cells: [origin] }],
      remove: [],
    });
  });
});
