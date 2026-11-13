import { describe, expect, it } from 'vitest';
import { battle, fighter } from '../test-fixtures.js';
import { chooseAiAction, matchupScore } from './ai.js';
import { activeFighter, applyTurn } from './engine.js';
import { BASE_MOVE_ID } from './moves.js';

describe('chooseAiAction', () => {
  it('Agressif : utilise la capacité disponible la plus forte', () => {
    const state = battle(
      fighter('flamorce', { level: 20, moves: [BASE_MOVE_ID, 'braise', 'fournaise'] }),
      fighter('florace'),
    );
    expect(chooseAiAction(state, 'a', 'aggressive')).toEqual({ kind: 'move', move: 'fournaise' });
    activeFighter(state, 'a').breath = 2;
    expect(chooseAiAction(state, 'a', 'aggressive')).toEqual({ kind: 'move', move: 'braise' });
    activeFighter(state, 'a').breath = 0;
    expect(chooseAiAction(state, 'a', 'aggressive')).toEqual({ kind: 'move', move: BASE_MOVE_ID });
  });

  it('Usure : soigne une créature affaiblie, renforce tant que l’adversaire est en forme', () => {
    const state = battle(
      fighter('aquajet', { moves: [BASE_MOVE_ID, 'averse', 'hydratation'] }),
      fighter('flamorce'),
    );
    activeFighter(state, 'a').hp = 30;
    expect(chooseAiAction(state, 'a', 'attrition')).toEqual({ kind: 'move', move: 'hydratation' });

    const buff = battle(
      fighter('taupiot', { moves: [BASE_MOVE_ID, 'ancrage'] }),
      fighter('flamorce'),
    );
    expect(chooseAiAction(buff, 'a', 'attrition')).toEqual({ kind: 'move', move: 'ancrage' });
    activeFighter(buff, 'b').hp = 20;
    expect(chooseAiAction(buff, 'a', 'attrition')).toEqual({ kind: 'move', move: BASE_MOVE_ID });
  });

  it('Contre-type : change vers la créature avantagée, puis attaque', () => {
    // Feu contre Eau : désavantagé ; Plante, sur le banc, est avantagée.
    const state = battle([fighter('flamorce'), fighter('florace')], fighter('aquajet'));
    expect(chooseAiAction(state, 'a', 'counter')).toEqual({ kind: 'switch', to: 1 });
    // Une créature qui vient d'entrer reste au moins un tour : pas de va-et-vient.
    const justSwitched = {
      ...state,
      turn: 3,
      sides: { ...state.sides, a: { ...state.sides.a, activeSince: 3 } },
    };
    expect(chooseAiAction(justSwitched, 'a', 'counter')).toEqual({
      kind: 'move',
      move: BASE_MOVE_ID,
    });
  });

  it('remplace une créature K.O. par la mieux placée', () => {
    const strong = fighter('aquajet', { stats: { hp: 100, atk: 10_000, spd: 200, def: 100 } });
    const state = battle(
      strong,
      [
        fighter('florace', { stats: { hp: 1, atk: 1, spd: 1, def: 1 } }),
        fighter('flamorce'),
        fighter('apivolt'),
      ],
      3,
    );
    const elan = { kind: 'move', move: BASE_MOVE_ID } as const;
    const afterKo = applyTurn(state, elan, elan).state;
    expect(chooseAiAction(afterKo, 'a', 'aggressive')).toBeNull();
    // Électrique bat Eau ; Feu est désavantagé.
    expect(chooseAiAction(afterKo, 'b', 'aggressive')).toEqual({ kind: 'switch', to: 2 });
  });

  it('ne fait rien une fois le combat terminé', () => {
    const ended = applyTurn(
      battle(fighter('flamorce'), fighter('aquajet')),
      { kind: 'forfeit' },
      {
        kind: 'forfeit',
      },
    ).state;
    expect(ended.outcome).toEqual({ winner: null, reason: 'forfeit' });
    expect(chooseAiAction(ended, 'a', 'aggressive')).toBeNull();
  });
});

describe('matchupScore', () => {
  it('est positif pour le type avantagé, symétrique sinon', () => {
    expect(matchupScore('water', 'fire')).toBeGreaterThan(0);
    expect(matchupScore('fire', 'water')).toBeLessThan(0);
    expect(matchupScore('normal', 'fire')).toBe(0);
  });
});
