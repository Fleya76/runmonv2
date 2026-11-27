import { describe, expect, it } from 'vitest';
import { encounterReason, noEncounterHint } from './encounter-text';

const run = { terrain: ['park', 'river'] as const, elevationGainM: 420 };
const meters = (value: number) => `${value} m`;

describe('encounterReason', () => {
  it('cite le milieu réellement traversé', () => {
    const reason = encounterReason({ category: 'water', terrainAnyOf: ['lake', 'river'] }, run);
    expect(reason).toBe('Repérée sur votre parcours : Rivière');
  });

  it('explique les conditions de sortie', () => {
    expect(encounterReason({ category: 'earth', minElevationGainM: 400 }, run)).toBe(
      'Attirée par vos 420 m de dénivelé',
    );
    expect(encounterReason({ category: 'social', minGroupSize: 5 }, run)).toBe(
      'Attirée par votre sortie de groupe',
    );
  });

  it('ne donne pas de raison pour une espèce sans condition', () => {
    expect(encounterReason({ category: 'normal' }, run)).toBeNull();
    expect(encounterReason(null, run)).toBeNull();
  });

  it('ne présente jamais la chaleur comme un objectif', () => {
    expect(encounterReason({ category: 'fire', minTemperatureC: 33 }, run)).toBeNull();
  });
});

describe('noEncounterHint', () => {
  it('indique la distance minimale', () => {
    expect(noEncounterHint(700, meters)).toContain('il manquait 300 m');
  });

  it('indique le prochain palier de chance', () => {
    const hint = noEncounterHint(4_200, meters);
    expect(hint).toContain('À 5000 m, vous aurez 2 chances');
    expect(hint).toContain('il manquait 800 m');
  });

  it('passe au palier suivant une fois 5 km atteints', () => {
    expect(noEncounterHint(5_000, meters)).toContain('À 10000 m, vous aurez 3 chances');
  });

  it('ne promet plus de chance au maximum de tirages', () => {
    expect(noEncounterHint(12_000, meters)).not.toContain('il manquait');
  });
});
