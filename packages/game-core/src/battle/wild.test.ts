import { describe, expect, it } from 'vitest';
import { battle, fighter } from '../test-fixtures.js';
import { activeFighter, applyTurn, captureChance, startBattle } from './engine.js';
import { BASE_MOVE_ID } from './moves.js';
import { runQuickBattle } from './quick.js';
import { type BattleAction, BattleErrorCode, BattleRuleError } from './state.js';
import { captureBaseChance, startWildBattle, wildCreature, wildResult } from './wild.js';
import { RULES_VERSION } from '../rules.js';

const elan: BattleAction = { kind: 'move', move: BASE_MOVE_ID };
const capture: BattleAction = { kind: 'capture' };

function wild(seed = 1, player = fighter('flamorce', { level: 12 })) {
  return startWildBattle({ player, wildSpeciesId: 'gouttard', seed });
}

describe('rencontre sauvage', () => {
  it('oppose une créature sauvage du même niveau, sans soutien', () => {
    const creature = wildCreature('gouttard', 12);
    expect(creature.level).toBe(12);
    expect(creature.moves).toEqual(['elan', 'averse']);
    expect(wildCreature('gouttard', 80).level).toBe(50);
  });

  it('multiplie la chance de capture par 1 + PV perdus, jusqu’à ×2', () => {
    const state = wild();
    const base = captureBaseChance('gouttard');
    expect(base).toBe(0.5);
    expect(captureChance(state)).toBeCloseTo(0.5);
    const target = activeFighter(state, 'b');
    target.hp = Math.round(target.maxHp * 0.4);
    expect(captureChance(state)).toBeCloseTo(0.5 * (1 + (1 - target.hp / target.maxHp)));
    target.hp = 0;
    expect(captureChance(state)).toBe(1);
  });

  it('termine le combat sur une capture réussie, sinon l’adversaire joue', () => {
    let captured = 0;
    for (let seed = 0; seed < 400; seed += 1) {
      const { state, events } = applyTurn(wild(seed), capture, elan);
      const roll = events.find((event) => event.kind === 'capture');
      expect(roll).toMatchObject({ side: 'a', chance: 0.5 });
      if (state.outcome) {
        captured += 1;
        expect(state.outcome).toEqual({ winner: 'a', reason: 'capture' });
        expect(wildResult(state)).toBe('captured');
        expect(events.some((event) => event.kind === 'move')).toBe(false);
      } else {
        expect(events.filter((event) => event.kind === 'move')).toEqual([
          expect.objectContaining({ side: 'b' }),
        ]);
      }
    }
    expect(captured / 400).toBeGreaterThan(0.43);
    expect(captured / 400).toBeLessThan(0.57);
  });

  it('tente une dernière capture, à ×2, quand la créature sauvage est K.O.', () => {
    const start = wild(4);
    activeFighter(start, 'b').hp = 1;
    const { state, events } = applyTurn(start, elan, elan);
    expect(state.outcome?.reason).toBe('ko');
    // Créature commune K.O. : 0,5 × 2 = capture assurée.
    expect(events.at(-2)).toMatchObject({ kind: 'capture', chance: 1, success: true });
    expect(events.at(-1)).toMatchObject({ kind: 'end', winner: 'a' });
    expect(wildResult(state)).toBe('captured');
  });

  it('laisse fuir la créature si le joueur perd ou s’enfuit', () => {
    const weak = fighter('flamorce', { level: 12, stats: { hp: 1, atk: 1, spd: 1, def: 1 } });
    const lost = runQuickBattle(wild(2, weak), { a: 'aggressive', b: 'aggressive' }).state;
    expect(lost.capture?.captured).toBe(false);
    expect(wildResult(lost)).toBe('lost');

    const fled = applyTurn(wild(), { kind: 'forfeit' }, elan).state;
    expect(wildResult(fled)).toBe('fled');
    expect(fled.capture?.captured).toBe(false);
  });

  it('refuse la capture hors rencontre ou au camp sauvage', () => {
    const code = (fn: () => unknown) => {
      try {
        fn();
        return null;
      } catch (error) {
        return error instanceof BattleRuleError ? error.code : 'OTHER';
      }
    };
    const plain = battle(fighter('flamorce'), fighter('aquajet'));
    expect(code(() => applyTurn(plain, capture, elan))).toBe(BattleErrorCode.CaptureNotAllowed);
    expect(code(() => applyTurn(wild(), elan, capture))).toBe(BattleErrorCode.CaptureNotAllowed);
    expect(
      startBattle(
        { a: { creatures: [fighter('flamorce')] }, b: { creatures: [fighter('aquajet')] } },
        1,
        RULES_VERSION,
      ).capture,
    ).toBeNull();
  });
});
