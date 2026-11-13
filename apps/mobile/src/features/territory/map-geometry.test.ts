import { describe, expect, it } from 'vitest';
import { boxKey, boxOfRegion, initialRegion, withAlpha } from './map-geometry';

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
    expect(initialRegion(null).latitude).toBeCloseTo(48.86, 1);
  });
});
