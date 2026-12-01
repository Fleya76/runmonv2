import { describe, expect, it } from 'vitest';
import {
  boxKey,
  boxOfRegion,
  distanceKm,
  farFromPilot,
  initialRegion,
  PILOT_CITY,
  withAlpha,
} from './map-geometry';

describe('géométrie de la carte', () => {
  it('aligne la zone demandée sur une grille, pour réutiliser le cache', () => {
    const a = boxOfRegion({
      latitude: 48.851,
      longitude: 2.351,
      latitudeDelta: 0.02,
      longitudeDelta: 0.02,
    });
    const b = boxOfRegion({
      latitude: 48.852,
      longitude: 2.352,
      latitudeDelta: 0.02,
      longitudeDelta: 0.02,
    });
    expect(a).toEqual({ minLat: 48.84, maxLat: 48.865, minLon: 2.34, maxLon: 2.365 });
    expect(a && boxKey(a)).toBe(b && boxKey(b));
  });

  it('ne demande rien quand la carte est trop dézoomée', () => {
    expect(
      boxOfRegion({ latitude: 48.85, longitude: 2.35, latitudeDelta: 0.5, longitudeDelta: 0.1 }),
    ).toBeNull();
  });

  it('ajoute une opacité à une couleur de token', () => {
    expect(withAlpha('#2f5bd3', 0.4)).toBe('#2f5bd366');
    expect(withAlpha('#2f5bd3', 1)).toBe('#2f5bd3ff');
  });

  it('centre la carte sur la zone du joueur, sinon sur Paris', () => {
    expect(initialRegion({ lat: 45, lon: 3 })).toMatchObject({ latitude: 45, longitude: 3 });
    // Sans zone : la ville pilote, Rouen.
    expect(initialRegion(null)).toMatchObject({
      latitude: PILOT_CITY.lat,
      longitude: PILOT_CITY.lon,
    });
  });
});

describe('farFromPilot', () => {
  const region = (latitude: number, longitude: number) => ({
    latitude,
    longitude,
    latitudeDelta: 0.02,
    longitudeDelta: 0.02,
  });

  it('distingue Rouen et ses campus de Paris', () => {
    // Paris–Rouen : environ 110 km à vol d'oiseau.
    expect(distanceKm({ lat: 48.8566, lon: 2.3522 }, PILOT_CITY)).toBeGreaterThan(100);
    expect(farFromPilot(region(48.8566, 2.3522))).toBe(true);
    // Campus du Madrillet, à environ 7 km du centre.
    expect(farFromPilot(region(49.383, 1.07))).toBe(false);
  });
});
