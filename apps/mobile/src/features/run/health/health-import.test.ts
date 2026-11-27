import { createActivityRequestSchema } from '@runmon/contracts';
import { describe, expect, it } from 'vitest';
import { latestWorkouts, toTrackPoints, uuidFromHash, type HealthWorkout } from './health-import';

const point = (t: number, extra = {}) => ({ lat: 49.44, lon: 1.09, t, ...extra });

describe('toTrackPoints', () => {
  it('trie les points et garde un seul point par horodatage', () => {
    const result = toTrackPoints([point(3000), point(1000), point(1000, { lat: 10 })]);
    expect(result.map((p) => p.t)).toEqual([1000, 3000]);
    expect(result[0]?.lat).toBe(49.44);
  });

  it('retire les positions invalides et les précisions négatives', () => {
    const result = toTrackPoints([
      point(1000),
      point(2000, { lat: 91 }),
      point(3000, { lon: Number.NaN }),
      point(4000, { accuracy: -1 }),
      point(Number.NaN),
    ]);
    expect(result.map((p) => p.t)).toEqual([1000]);
  });

  it('garde le point mais ignore une altitude hors limites', () => {
    const [low, valid] = toTrackPoints([point(1000, { alt: -501 }), point(2000, { alt: 120 })]);
    expect(low?.alt).toBeNull();
    expect(valid?.alt).toBe(120);
  });

  it('allège une trace trop longue', () => {
    const route = Array.from({ length: 100 }, (_, i) => point(1000 + i));
    expect(toTrackPoints(route, 10).length).toBeLessThanOrEqual(10);
  });
});

describe('uuidFromHash', () => {
  const hash = 'ab'.repeat(32);

  it('est stable pour une même séance', () => {
    expect(uuidFromHash(hash)).toBe(uuidFromHash(hash));
  });

  it('produit un clientId accepté par le contrat', () => {
    const parsed = createActivityRequestSchema.safeParse({
      clientId: uuidFromHash(hash),
      kind: 'run',
      source: 'gpx',
      points: toTrackPoints([point(1000), point(2000)]),
    });
    expect(parsed.success).toBe(true);
  });
});

describe('latestWorkouts', () => {
  it('renvoie les plus récentes en premier, dans la limite', () => {
    const workout = (id: string, day: number): HealthWorkout => ({
      id,
      kind: 'run',
      startedAt: new Date(Date.UTC(2026, 10, day)),
      endedAt: new Date(Date.UTC(2026, 10, day, 1)),
    });
    const result = latestWorkouts([workout('a', 1), workout('c', 3), workout('b', 2)], 2);
    expect(result.map((w) => w.id)).toEqual(['c', 'b']);
  });
});
