import { describe, expect, it } from 'vitest';
import { decodePolyline, encodePolyline } from './polyline.js';

describe('polyline', () => {
  it('reproduit l’exemple de référence de Google', () => {
    const points = [
      { lat: 38.5, lon: -120.2 },
      { lat: 40.7, lon: -120.95 },
      { lat: 43.252, lon: -126.453 },
    ];
    expect(encodePolyline(points)).toBe('_p~iF~ps|U_ulLnnqC_mqNvxq`@');
    expect(decodePolyline('_p~iF~ps|U_ulLnnqC_mqNvxq`@')).toEqual(points);
  });

  it('fait l’aller-retour à 1e-5 degré près', () => {
    const points = [
      { lat: 48.856614, lon: 2.352222 },
      { lat: 48.85702, lon: 2.35301 },
      { lat: -33.8688, lon: 151.2093 },
    ];
    const decoded = decodePolyline(encodePolyline(points));
    decoded.forEach((p, i) => {
      expect(p.lat).toBeCloseTo(points[i]!.lat, 5);
      expect(p.lon).toBeCloseTo(points[i]!.lon, 5);
    });
    expect(encodePolyline([])).toBe('');
  });
});
