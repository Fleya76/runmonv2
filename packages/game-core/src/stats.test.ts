import { describe, expect, it } from 'vitest';
import { addTrainingPoints, computeStats, type Stats } from './stats.js';

const base: Stats = { hp: 93, atk: 69, spd: 69, def: 69 };
const zero: Stats = { hp: 0, atk: 0, spd: 0, def: 0 };

describe('computeStats (specs 3.1)', () => {
  it('vaut la base au niveau 1 sans entraînement', () => {
    expect(computeStats(base, 1, zero)).toEqual(base);
  });

  it('croît de 4 % de la base par niveau, puis ajoute les PE', () => {
    expect(computeStats(base, 26, { hp: 5, atk: 0, spd: 2, def: 0 })).toEqual({
      hp: 93 * 2 + 5,
      atk: 69 * 2,
      spd: 69 * 2 + 2,
      def: 69 * 2,
    });
  });

  it('distingue deux créatures de même espèce et niveau par leur entraînement', () => {
    const climber = computeStats(base, 20, { hp: 0, atk: 20, spd: 0, def: 0 });
    const sprinter = computeStats(base, 20, { hp: 0, atk: 0, spd: 20, def: 0 });
    expect(climber.atk).toBeGreaterThan(sprinter.atk);
    expect(sprinter.spd).toBeGreaterThan(climber.spd);
  });
});

describe('addTrainingPoints', () => {
  it('plafonne chaque stat à 1 PE par niveau', () => {
    expect(
      addTrainingPoints({ hp: 3, atk: 0, spd: 0, def: 0 }, { hp: 10, atk: 2, spd: 0, def: 0 }, 5),
    ).toEqual({ hp: 5, atk: 2, spd: 0, def: 0 });
  });

  it('ne retire jamais de points', () => {
    expect(
      addTrainingPoints({ hp: 3, atk: 0, spd: 0, def: 0 }, { hp: -3, atk: 0, spd: 0, def: 0 }, 5),
    ).toEqual({ hp: 3, atk: 0, spd: 0, def: 0 });
  });
});
