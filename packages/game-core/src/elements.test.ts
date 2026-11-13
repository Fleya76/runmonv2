import { describe, expect, it } from 'vitest';
import { ELEMENT_TYPES, typeMultiplier } from './elements.js';

describe('table des types (specs 4.4)', () => {
  it.each([
    ['water', 'fire', 1.3],
    ['water', 'plant', 0.75],
    ['fire', 'wind', 1.3],
    ['electric', 'earth', 0.75],
    ['dark', 'endurance', 1.3],
    ['endurance', 'dark', 0.75],
    ['social', 'normal', 1.3],
    ['water', 'water', 1],
  ] as const)('%s contre %s : ×%f', (attacker, defender, expected) => {
    expect(typeMultiplier(attacker, defender)).toBe(expected);
  });

  it('Normal n’est ni fort ni faible en attaque', () => {
    for (const defender of ELEMENT_TYPES) expect(typeMultiplier('normal', defender)).toBe(1);
  });

  it('chaque type autre que Normal a au moins une faiblesse en attaque', () => {
    for (const attacker of ELEMENT_TYPES.filter((t) => t !== 'normal')) {
      expect(ELEMENT_TYPES.some((defender) => typeMultiplier(attacker, defender) < 1)).toBe(true);
    }
  });
});
