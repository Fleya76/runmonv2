import { describe, expect, it } from 'vitest';
import { EMPTY_RUN_METRICS } from '../activity/run-context.js';
import { ELEMENT_TYPES } from '../elements.js';
import {
  BASE_MOVE_ID,
  findMove,
  getMove,
  MOVE_IDS,
  SUPPORT_CONDITIONS,
  typeMovesOf,
} from './moves.js';
import { otherSide } from './state.js';

describe('catalogue des capacités (specs 4.5)', () => {
  it('compte l’attaque de base et trois capacités par type, sans doublon', () => {
    expect(MOVE_IDS).toHaveLength(1 + 3 * ELEMENT_TYPES.length);
    expect(new Set(MOVE_IDS).size).toBe(MOVE_IDS.length);
    expect(MOVE_IDS).toContain(BASE_MOVE_ID);
  });

  it('fait de l’attaque de base une attaque gratuite du type de son utilisateur', () => {
    const base = getMove(BASE_MOVE_ID);
    expect(base.slot).toBe('base');
    expect(base.type).toBeNull();
    expect(base.breathCost).toBe(0);
    expect(base.power).toBeGreaterThan(0);
  });

  it.each(ELEMENT_TYPES)(
    'range les capacités %s dans le bon emplacement et le bon type',
    (type) => {
      const moves = typeMovesOf(type);
      for (const slot of ['type', 'support', 'signature'] as const) {
        expect(moves[slot].slot).toBe(slot);
        expect(moves[slot].type).toBe(type);
        expect(moves[slot].breathCost).toBeGreaterThan(0);
      }
      expect(moves.support.power).toBe(0);
      expect(moves.support.effects.length).toBeGreaterThan(0);
      expect(moves.type.power).toBeGreaterThan(0);
      expect(moves.signature.power).toBeGreaterThan(moves.type.power);
      expect(moves.signature.breathCost).toBeGreaterThan(moves.type.breathCost);
    },
  );

  it('garde les probabilités des effets entre 0 et 1', () => {
    for (const id of MOVE_IDS) {
      const move = getMove(id);
      expect(move.critChance).toBeGreaterThanOrEqual(0);
      expect(move.critChance).toBeLessThanOrEqual(1);
      expect(move.ignoreDefense).toBeGreaterThanOrEqual(0);
      expect(move.ignoreDefense).toBeLessThanOrEqual(1);
      for (const effect of move.effects) {
        if ('chance' in effect && effect.chance !== undefined) {
          expect(effect.chance).toBeGreaterThan(0);
          expect(effect.chance).toBeLessThanOrEqual(1);
        }
      }
    }
  });

  it('signale une capacité inconnue', () => {
    expect(findMove('inconnue')).toBeUndefined();
    expect(() => getMove('inconnue')).toThrow('Capacité inconnue : inconnue');
  });
});

describe('SUPPORT_CONDITIONS', () => {
  it.each(ELEMENT_TYPES)('demande au moins une sortie pour le soutien %s', (type) => {
    const condition = SUPPORT_CONDITIONS[type];
    expect(condition.min).toBeGreaterThan(0);
    // Une créature fraîchement capturée ne remplit aucune condition.
    expect(EMPTY_RUN_METRICS[condition.metric]).toBeLessThan(condition.min);
  });
});

describe('otherSide', () => {
  it('renvoie le camp adverse', () => {
    expect(otherSide('a')).toBe('b');
    expect(otherSide('b')).toBe('a');
  });
});
