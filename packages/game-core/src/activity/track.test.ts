import { describe, expect, it } from 'vitest';
import { straightTrack } from '../test-fixtures.js';
import {
  creditableXp,
  isLinearTrack,
  summarizeTrack,
  timeOverlapRatio,
  validSegments,
} from './track.js';

describe('summarizeTrack (anti-triche, specs 5.5)', () => {
  it('mesure un footing à 10 km/h', () => {
    // 361 points toutes les 5 s = 30 min à 10 km/h = 5 km.
    const summary = summarizeTrack(straightTrack({ points: 361, speedKmh: 10 }));
    expect(summary.rejection).toBeNull();
    expect(summary.durationS).toBe(1800);
    expect(summary.validDistanceM).toBeGreaterThan(4_990);
    expect(summary.validDistanceM).toBeLessThan(5_010);
    expect(summary.validDistanceM).toBe(summary.rawDistanceM);
    expect(isLinearTrack(summary)).toBe(true);
  });

  describe('pauses déclarées par l’application', () => {
    // 15 min à 10 km/h, pause de 10 min, puis 15 min repartant du même point de départ :
    // sans pause, le segment de reprise ajouterait 2,5 km faits « pendant la pause ».
    const before = straightTrack({ points: 181, speedKmh: 10 });
    const lastBefore = before.at(-1)?.t ?? 0;
    const pause = { from: lastBefore + 1_000, to: lastBefore + 601_000 };
    const after = straightTrack({ points: 181, speedKmh: 10, start: pause.to + 1_000 });
    const points = [...before, ...after];

    it('retire la durée de la pause et le chemin qui l’enjambe', () => {
      const paused = summarizeTrack(points, { pauses: [pause] });
      const plain = summarizeTrack(points);
      expect(plain.durationS).toBe(1800 + 602);
      expect(paused.durationS).toBe(1800 + 2);
      expect(paused.validDistanceM).toBeGreaterThan(4_990);
      expect(paused.validDistanceM).toBeLessThan(5_010);
      expect(plain.validDistanceM).toBeGreaterThan(7_000);
    });

    it('ignore une pause qui contient des points (elle gonflerait l’allure)', () => {
      const fake = { from: before[10]?.t ?? 0, to: before[100]?.t ?? 0 };
      expect(summarizeTrack(before, { pauses: [fake] }).durationS).toBe(900);
    });

    it('ignore une pause hors de la sortie ou chevauchant une autre', () => {
      const outside = { from: lastBefore + 3_600_000, to: lastBefore + 3_700_000 };
      const overlapping = { from: pause.from + 1_000, to: pause.to - 1_000 };
      const summary = summarizeTrack(points, { pauses: [pause, overlapping, outside] });
      expect(summary.durationS).toBe(1800 + 2);
    });
  });

  describe('allure soutenue (règles v6)', () => {
    it('refuse 30 min de vélo à 22 km/h, sous le plafond de 25 km/h par segment', () => {
      const summary = summarizeTrack(straightTrack({ points: 361, speedKmh: 22 }));
      expect(summary.validDistanceM).toBe(0);
      expect(summary.rejection).toBe('MOSTLY_TOO_FAST');
    });

    it('accepte un footing rapide à 16 km/h', () => {
      const summary = summarizeTrack(straightTrack({ points: 361, speedKmh: 16 }));
      expect(summary.rejection).toBeNull();
      expect(summary.validDistanceM).toBe(summary.rawDistanceM);
    });

    it('accepte un sprint d’une minute à 22 km/h au milieu d’un footing', () => {
      const jog = straightTrack({ points: 121, speedKmh: 10 });
      const lastJog = jog.at(-1);
      const sprint = straightTrack({
        points: 13,
        speedKmh: 22,
        start: (lastJog?.t ?? 0) + 5_000,
      }).map((point) => ({ ...point, lat: point.lat - 48.85 + (lastJog?.lat ?? 0) }));
      const summary = summarizeTrack([...jog, ...sprint]);
      expect(summary.tooFastSegments).toBe(0);
    });

    it('rejette aussi ces segments pour la carte', () => {
      expect(validSegments(straightTrack({ points: 361, speedKmh: 22 }))).toEqual([]);
    });
  });

  it('refuse une activité en voiture', () => {
    const summary = summarizeTrack(straightTrack({ points: 200, speedKmh: 50 }));
    expect(summary.validDistanceM).toBe(0);
    expect(summary.tooFastSegments).toBe(199);
    expect(summary.rejection).toBe('MOSTLY_TOO_FAST');
  });

  it('ignore un passage en voiture au milieu d’une course, sans refuser la sortie', () => {
    const run = straightTrack({ points: 361, speedKmh: 10 });
    const last = run.at(-1);
    if (!last) throw new Error('tracé vide');
    // 1 minute à 60 km/h (1 km), puis reprise de la course.
    const car = straightTrack({ points: 13, speedKmh: 60, start: last.t + 5_000 }).map((p) => ({
      ...p,
      lat: p.lat + (last.lat - 48.85),
    }));
    const summary = summarizeTrack([...run, ...car]);
    expect(summary.rejection).toBeNull();
    expect(summary.tooFastSegments).toBeGreaterThan(0);
    expect(summary.validDistanceM).toBeLessThan(5_100);
  });

  it('ignore les sauts GPS', () => {
    const points = straightTrack({ points: 100, speedKmh: 10, stepS: 2 });
    const jumped = points.map((p, i) => (i === 50 ? { ...p, lat: p.lat + 0.01 } : p));
    const summary = summarizeTrack(jumped);
    expect(summary.gpsJumps).toBe(2);
    expect(summary.validDistanceM).toBeLessThan(summarizeTrack(points).validDistanceM);
  });

  it('écarte les points imprécis et les doublons, trie par horodatage', () => {
    const points = straightTrack({ points: 50, speedKmh: 10 });
    const noisy = [
      ...points.slice().reverse(),
      { ...points[10]!, accuracy: 500 },
      { ...points[20]! },
    ];
    const summary = summarizeTrack(noisy);
    expect(summary.inaccuratePoints).toBe(1);
    expect(summary.validDistanceM).toBe(summarizeTrack(points).validDistanceM);
  });

  it('cumule le dénivelé positif sans additionner le bruit', () => {
    // Montée régulière de 1 m par point sur 100 points, avec un bruit de ±1 m.
    const climb = straightTrack({
      points: 101,
      speedKmh: 8,
      alt: (i) => 100 + i + (i % 2 ? 1 : -1),
    });
    expect(summarizeTrack(climb).elevationGainM).toBeGreaterThanOrEqual(96);
    expect(summarizeTrack(climb).elevationGainM).toBeLessThanOrEqual(102);

    const flatNoise = straightTrack({
      points: 101,
      speedKmh: 8,
      alt: (i) => 100 + (i % 2 ? 2 : -0),
    });
    expect(summarizeTrack(flatNoise).elevationGainM).toBe(0);
  });

  it('refuse un tracé de moins de deux points', () => {
    expect(summarizeTrack([]).rejection).toBe('TOO_FEW_POINTS');
    expect(summarizeTrack(straightTrack({ points: 1, speedKmh: 10 })).rejection).toBe(
      'TOO_FEW_POINTS',
    );
  });
});

describe('isLinearTrack', () => {
  it('distingue une boucle d’un aller simple', () => {
    expect(isLinearTrack({ validDistanceM: 10_000, startEndDistanceM: 200 })).toBe(false);
    expect(isLinearTrack({ validDistanceM: 10_000, startEndDistanceM: 6_000 })).toBe(true);
    expect(isLinearTrack({ validDistanceM: 0, startEndDistanceM: 0 })).toBe(false);
  });
});

describe('timeOverlapRatio', () => {
  it('mesure le recouvrement par rapport à l’activité la plus courte', () => {
    expect(timeOverlapRatio({ startedAt: 0, endedAt: 100 }, { startedAt: 10, endedAt: 100 })).toBe(
      1,
    );
    expect(timeOverlapRatio({ startedAt: 0, endedAt: 100 }, { startedAt: 50, endedAt: 150 })).toBe(
      0.5,
    );
    expect(timeOverlapRatio({ startedAt: 0, endedAt: 100 }, { startedAt: 100, endedAt: 200 })).toBe(
      0,
    );
  });
});

describe('creditableXp', () => {
  it('crédite la distance validée', () => {
    expect(creditableXp({ validDistanceM: 5_432.7, kind: 'run', alreadyCreditedTodayM: 0 })).toBe(
      5_432,
    );
  });

  it('plafonne à 60 km par jour', () => {
    expect(
      creditableXp({ validDistanceM: 20_000, kind: 'run', alreadyCreditedTodayM: 50_000 }),
    ).toBe(10_000);
    expect(
      creditableXp({ validDistanceM: 5_000, kind: 'run', alreadyCreditedTodayM: 60_000 }),
    ).toBe(0);
  });
});

describe('validSegments', () => {
  it('ne garde que les segments qui comptent, avec leur longueur', () => {
    const walk = straightTrack({ points: 11, speedKmh: 10, stepS: 5 });
    const segments = validSegments(walk);
    expect(segments).toHaveLength(10);
    const total = segments.reduce((sum, segment) => sum + segment.distanceM, 0);
    expect(total).toBeCloseTo(summarizeTrack(walk).validDistanceM, -1);

    const car = straightTrack({ points: 11, speedKmh: 60, stepS: 5 });
    expect(validSegments(car)).toEqual([]);
  });
});
