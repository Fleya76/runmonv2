import { describe, expect, it } from 'vitest';
import {
  grantsActivityRead,
  importableKind,
  isAllowedReturnUrl,
  returnWith,
  toTrackPoints,
} from './strava-rules.js';

describe('importableKind', () => {
  const base = { manual: false, trainer: false };
  it('importe course et trail comme des courses, marche et randonnée comme des marches', () => {
    expect(importableKind({ ...base, sportType: 'Run' })).toBe('run');
    expect(importableKind({ ...base, sportType: 'TrailRun' })).toBe('run');
    expect(importableKind({ ...base, sportType: 'Hike' })).toBe('walk');
  });

  it('ignore les autres sports, les saisies manuelles et le tapis', () => {
    expect(importableKind({ ...base, sportType: 'Ride' })).toBeNull();
    expect(importableKind({ ...base, sportType: 'VirtualRun' })).toBeNull();
    expect(importableKind({ ...base, sportType: 'Run', manual: true })).toBeNull();
    expect(importableKind({ ...base, sportType: 'Run', trainer: true })).toBeNull();
  });
});

describe('toTrackPoints', () => {
  it('date chaque point depuis le départ et borne l’altitude', () => {
    const start = new Date('2026-11-16T08:00:00Z');
    const points = toTrackPoints(start, {
      time: [0, 5, 10],
      latlng: [
        [48.85, 2.35],
        [48.851, 2.35],
        [48.852, 2.35],
      ],
      altitude: [35, 36, 12_000],
    });
    expect(points).toEqual([
      { lat: 48.85, lon: 2.35, t: start.getTime(), alt: 35, accuracy: null },
      { lat: 48.851, lon: 2.35, t: start.getTime() + 5000, alt: 36, accuracy: null },
      { lat: 48.852, lon: 2.35, t: start.getTime() + 10_000, alt: 9_000, accuracy: null },
    ]);
  });

  it('s’arrête au plus court des flux, sans altitude au besoin', () => {
    const points = toTrackPoints(new Date(0), {
      time: [0, 5],
      latlng: [[1, 2]],
      altitude: null,
    });
    expect(points).toEqual([{ lat: 1, lon: 2, t: 0, alt: null, accuracy: null }]);
  });
});

describe('grantsActivityRead', () => {
  it('exige la lecture des activités', () => {
    expect(grantsActivityRead('read,activity:read_all')).toBe(true);
    expect(grantsActivityRead('read,activity:read')).toBe(true);
    expect(grantsActivityRead('read')).toBe(false);
    expect(grantsActivityRead(undefined)).toBe(false);
  });
});

describe('isAllowedReturnUrl', () => {
  const prefixes = ['runmon://', 'exp://'];
  it('n’accepte que les préfixes configurés', () => {
    expect(isAllowedReturnUrl('runmon://strava', prefixes)).toBe(true);
    expect(isAllowedReturnUrl('exp://192.168.1.10:8081/--/strava', prefixes)).toBe(true);
    expect(isAllowedReturnUrl('https://evil.example/strava', prefixes)).toBe(false);
    expect(isAllowedReturnUrl('runmon://strava\nLocation: x', prefixes)).toBe(false);
    expect(isAllowedReturnUrl('pas une url', prefixes)).toBe(false);
  });

  it('ajoute l’issue à l’adresse de retour', () => {
    expect(returnWith('runmon://strava', 'connected')).toBe('runmon://strava?status=connected');
    expect(returnWith('exp://h:8081/--/strava?a=1', 'denied')).toBe(
      'exp://h:8081/--/strava?a=1&status=denied',
    );
  });
});
