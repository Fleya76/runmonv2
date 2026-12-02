import { RULES } from '@runmon/game-core';
import { describe, expect, it } from 'vitest';
import { GPS_FORCE_START_AFTER_MS, gpsReadiness } from './gps-readiness';

describe('gpsReadiness', () => {
  it('cherche tant qu’aucune position n’est arrivée', () => {
    expect(gpsReadiness(null, 0)).toBe('searching');
    expect(gpsReadiness(null, GPS_FORCE_START_AFTER_MS - 1)).toBe('searching');
  });

  it('autorise le départ quand même après le délai, sans position précise', () => {
    expect(gpsReadiness(null, GPS_FORCE_START_AFTER_MS)).toBe('weak');
    expect(gpsReadiness({ accuracyM: 120 }, GPS_FORCE_START_AFTER_MS + 5_000)).toBe('weak');
  });

  it('est prêt dès une position que la sortie garderait', () => {
    expect(gpsReadiness({ accuracyM: RULES.track.maxAccuracyM }, 0)).toBe('ready');
    expect(gpsReadiness({ accuracyM: 8 }, GPS_FORCE_START_AFTER_MS + 1)).toBe('ready');
  });

  it('accepte une précision inconnue, comme la sortie', () => {
    expect(gpsReadiness({ accuracyM: null }, 0)).toBe('ready');
  });

  it('écarte une position trop imprécise', () => {
    expect(gpsReadiness({ accuracyM: RULES.track.maxAccuracyM + 1 }, 0)).toBe('searching');
  });
});
