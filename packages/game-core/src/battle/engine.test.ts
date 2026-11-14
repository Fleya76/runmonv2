import { describe, expect, it } from 'vitest';
import { EMPTY_RUN_METRICS } from '../activity/run-context.js';
import { RULES_VERSION } from '../rules.js';
import { battle, fighter } from '../test-fixtures.js';
import { totalXpForLevel } from '../xp.js';
import {
  activeFighter,
  applyTurn,
  dodgeChance,
  expectedDamage,
  maxBreathFor,
  startBattle,
} from './engine.js';
import { BASE_MOVE_ID, getMove, learnedMoves } from './moves.js';
import { runQuickBattle } from './quick.js';
import { type BattleAction, BattleErrorCode, BattleRuleError, type BattleState } from './state.js';

const elan: BattleAction = { kind: 'move', move: BASE_MOVE_ID };

/** Le même combat sous les règles v3 : la formule de base, sans les passifs de rôle (v4). */
const noRoles = (state: BattleState): BattleState => ({ ...state, rulesVersion: 3 });

function play(state: BattleState, a: BattleAction | null, b: BattleAction | null) {
  return applyTurn(state, a, b);
}

function errorCode(fn: () => unknown): string | null {
  try {
    fn();
    return null;
  } catch (error) {
    return error instanceof BattleRuleError ? error.code : 'OTHER';
  }
}

describe('startBattle', () => {
  it('met chaque créature à ses PV et à son Souffle max', () => {
    const state = battle(fighter('flamorce'), fighter('moinarun'));
    expect(activeFighter(state, 'a')).toMatchObject({ hp: 100, maxHp: 100, breath: 4 });
    expect(activeFighter(state, 'b')).toMatchObject({ breath: 5 });
    expect(state.expecting).toEqual({ a: 'action', b: 'action' });
  });

  it('calcule le Souffle max à partir des PV de base de l’espèce', () => {
    expect(maxBreathFor('aquajet')).toBe(4); // PV de base 69
    expect(maxBreathFor('moinarun')).toBe(5); // PV de base 107
  });

  it('ajoute toujours l’attaque de base', () => {
    const state = battle(fighter('flamorce', { moves: ['braise'] }), fighter('aquajet'));
    expect(activeFighter(state, 'a').moves).toEqual([BASE_MOVE_ID, 'braise']);
  });

  it('rejoue un combat de n’importe quelle version passée des règles', () => {
    const team = { creatures: [fighter('flamorce')] };
    for (let version = 1; version <= RULES_VERSION; version += 1) {
      const state = startBattle({ a: team, b: team }, 7, version);
      expect(state.rulesVersion).toBe(version);
      expect(
        runQuickBattle(state, { a: 'aggressive', b: 'aggressive' }).state.outcome,
      ).not.toBeNull();
    }
  });

  it('refuse une version future des règles, une équipe vide ou trop grande', () => {
    const team = { creatures: [fighter('flamorce')] };
    expect(() => startBattle({ a: team, b: team }, 1, RULES_VERSION + 1)).toThrow();
    expect(() => startBattle({ a: team, b: team }, 1, 0)).toThrow();
    expect(() => startBattle({ a: { creatures: [] }, b: team }, 1, RULES_VERSION)).toThrow();
    const six = { creatures: Array.from({ length: 6 }, () => fighter('flamorce')) };
    expect(() => startBattle({ a: six, b: team }, 1, RULES_VERSION)).toThrow();
  });

  it('refuse une capacité inconnue', () => {
    expect(() =>
      battle(fighter('flamorce', { moves: ['inconnue'] }), fighter('aquajet')),
    ).toThrow();
  });
});

describe('formule de dégâts (specs 4.3)', () => {
  it('applique puissance × ATQ / (ATQ + DEF) × type', () => {
    expect(
      expectedDamage(
        noRoles(battle(fighter('flamorce'), fighter('florace'))),
        'a',
        getMove('elan'),
      ),
    ).toBe(40 * 0.5 * 1.3);
    expect(
      expectedDamage(
        noRoles(battle(fighter('flamorce'), fighter('aquajet'))),
        'a',
        getMove('elan'),
      ),
    ).toBe(40 * 0.5 * 0.75);
  });

  it('suit la croissance de niveau de l’attaquant', () => {
    const state = noRoles(battle(fighter('flamorce', { level: 11 }), fighter('flamorce')));
    expect(expectedDamage(state, 'a', getMove('elan'))).toBeCloseTo(40 * 0.5 * 1.4);
  });

  it('applique les crans, l’ignorance de DEF et la posture gagnante', () => {
    const state = noRoles(battle(fighter('pipistrot'), fighter('flamorce')));
    activeFighter(state, 'a').stages.atk = 2;
    // ATQ 140 contre DEF 100.
    expect(expectedDamage(state, 'a', getMove('elan'))).toBeCloseTo((40 * 140) / 240);
    // Ombre ignore 30 % de la DEF.
    expect(expectedDamage(state, 'a', getMove('ombre'))).toBeCloseTo((75 * 140) / 210);

    const postures = startBattle(
      {
        a: { creatures: [fighter('flamorce')], posture: 'offensive' },
        b: { creatures: [fighter('flamorce')], posture: 'balanced' },
      },
      1,
      3,
    );
    // Offensive : ATQ +20 %, et bat Équilibrée (+10 %).
    expect(expectedDamage(postures, 'a', getMove('elan'))).toBeCloseTo(((40 * 120) / 220) * 1.1);
  });

  it('renforce Longue foulée après le 5e tour', () => {
    const state = battle(fighter('flamorce'), fighter('flamorce'));
    const move = getMove('longue-foulee');
    const early = expectedDamage(state, 'a', move);
    expect(expectedDamage({ ...state, turn: 5 }, 'a', move)).toBeCloseTo(early * 1.5);
  });

  it('plafonne l’esquive à 25 %, bonus de Nuit noire en plus', () => {
    expect(dodgeChance(battle(fighter('flamorce'), fighter('flamorce')), 'a')).toBeCloseTo(0.05);
    const fast = battle(
      fighter('flamorce'),
      fighter('flamorce', { stats: { hp: 100, atk: 100, spd: 200, def: 100 } }),
    );
    expect(dodgeChance(fast, 'a')).toBeCloseTo(0.15);
    const faster = battle(
      fighter('flamorce'),
      fighter('flamorce', { stats: { hp: 100, atk: 100, spd: 600, def: 100 } }),
    );
    expect(dodgeChance(faster, 'a')).toBeCloseTo(0.25);
    activeFighter(faster, 'b').dodgeBonus = { bonus: 0.15, turnsLeft: 3 };
    expect(dodgeChance(faster, 'a')).toBeCloseTo(0.4);
  });
});

describe('applyTurn', () => {
  it('ne modifie pas l’état reçu', () => {
    const state = battle(fighter('flamorce'), fighter('aquajet'));
    const before = JSON.stringify(state);
    play(state, elan, elan);
    expect(JSON.stringify(state)).toBe(before);
  });

  it('fait agir la créature la plus rapide en premier', () => {
    const state = battle(
      fighter('flamorce', { stats: { hp: 100, atk: 100, spd: 50, def: 100 } }),
      fighter('aquajet', { stats: { hp: 100, atk: 100, spd: 150, def: 100 } }),
    );
    const firstMove = play(state, elan, elan).events.find((event) => event.kind === 'move');
    expect(firstMove).toMatchObject({ side: 'b' });
  });

  it('fait passer la priorité avant la vitesse', () => {
    const state = battle(
      fighter('hirondine', { moves: ['rafale'], stats: { hp: 100, atk: 100, spd: 10, def: 100 } }),
      fighter('flamorce', { stats: { hp: 100, atk: 100, spd: 300, def: 100 } }),
    );
    const firstMove = play(state, { kind: 'move', move: 'rafale' }, elan).events.find(
      (event) => event.kind === 'move',
    );
    expect(firstMove).toMatchObject({ side: 'a', move: 'rafale' });
  });

  it('dépense le Souffle et en rend 1 par tour', () => {
    const state = battle(fighter('flamorce', { moves: ['fournaise'] }), fighter('aquajet'));
    const after = play(state, { kind: 'move', move: 'fournaise' }, elan).state;
    expect(activeFighter(after, 'a').breath).toBe(4 - 4 + 1);
    expect(errorCode(() => play(after, { kind: 'move', move: 'fournaise' }, elan))).toBe(
      BattleErrorCode.NotEnoughBreath,
    );
  });

  it('refuse une capacité non apprise, un changement impossible ou une action en trop', () => {
    const state = battle([fighter('flamorce'), fighter('aquajet')], fighter('aquajet'));
    expect(errorCode(() => play(state, { kind: 'move', move: 'braise' }, elan))).toBe(
      BattleErrorCode.UnknownMove,
    );
    expect(errorCode(() => play(state, { kind: 'switch', to: 0 }, elan))).toBe(
      BattleErrorCode.InvalidSwitch,
    );
    expect(errorCode(() => play(state, { kind: 'switch', to: 5 }, elan))).toBe(
      BattleErrorCode.InvalidSwitch,
    );
    expect(errorCode(() => play(state, elan, null))).toBe(BattleErrorCode.ActionRequired);
  });

  it('fait coûter le tour à un changement et remet les crans à zéro', () => {
    const state = battle([fighter('flamorce'), fighter('aquajet')], fighter('aquajet'));
    activeFighter(state, 'a').stages.atk = 2;
    const { state: after, events } = play(state, { kind: 'switch', to: 1 }, elan);
    expect(events[0]).toMatchObject({ kind: 'switch', side: 'a', from: 0, to: 1 });
    expect(events.filter((event) => event.kind === 'move')).toHaveLength(1);
    expect(after.sides.a.active).toBe(1);
    expect(after.sides.a.fighters[0]?.stages.atk).toBe(0);
    expect(after.turn).toBe(1);
  });

  it('attend le remplacement d’une créature K.O., sans compter de tour', () => {
    const strong = fighter('flamorce', { stats: { hp: 100, atk: 10_000, spd: 200, def: 100 } });
    const weak = fighter('florace', { stats: { hp: 10, atk: 10, spd: 10, def: 10 } });
    const state = battle(strong, [weak, fighter('aquajet')], 3);
    const { state: afterKo, events } = play(state, elan, elan);
    expect(events.some((event) => event.kind === 'ko' && event.side === 'b')).toBe(true);
    // La créature K.O. n'a pas agi.
    expect(events.filter((event) => event.kind === 'move')).toHaveLength(1);
    expect(afterKo.expecting).toEqual({ a: null, b: 'replace' });
    expect(afterKo.turn).toBe(1);

    expect(errorCode(() => play(afterKo, elan, { kind: 'switch', to: 1 }))).toBe(
      BattleErrorCode.ActionNotExpected,
    );
    expect(errorCode(() => play(afterKo, null, elan))).toBe(BattleErrorCode.ReplacementRequired);
    expect(errorCode(() => play(afterKo, null, { kind: 'switch', to: 0 }))).toBe(
      BattleErrorCode.InvalidSwitch,
    );

    const { state: replaced, events: replaceEvents } = play(afterKo, null, {
      kind: 'switch',
      to: 1,
    });
    expect(replaceEvents).toEqual([
      { kind: 'switch', side: 'b', from: 0, to: 1, replacement: true, turn: 2 },
    ]);
    expect(replaced.turn).toBe(1);
    expect(replaced.expecting).toEqual({ a: 'action', b: 'action' });
  });

  it('applique la brûlure et la fin d’un statut', () => {
    const state = battle(
      fighter('taupiot', { moves: ['ancrage'] }),
      fighter('taupiot', { moves: ['ancrage'] }),
    );
    activeFighter(state, 'b').status = { kind: 'burn', turnsLeft: 1 };
    const ancrage: BattleAction = { kind: 'move', move: 'ancrage' };
    const { state: after, events } = play(state, ancrage, ancrage);
    expect(activeFighter(after, 'b').hp).toBe(94);
    expect(activeFighter(after, 'b').status).toBeNull();
    expect(events).toContainEqual(
      expect.objectContaining({ kind: 'status-end', side: 'b', status: 'burn' }),
    );
    expect(activeFighter(after, 'a').stages.def).toBe(2);
  });

  it('bloque la récupération de Souffle d’une créature Essoufflée', () => {
    const state = battle(
      fighter('taupiot', { moves: ['ancrage'] }),
      fighter('taupiot', { moves: ['ancrage'] }),
    );
    activeFighter(state, 'b').status = { kind: 'winded', turnsLeft: 2 };
    const ancrage: BattleAction = { kind: 'move', move: 'ancrage' };
    const after = play(state, ancrage, ancrage).state;
    expect(activeFighter(after, 'a').breath).toBe(3);
    expect(activeFighter(after, 'b').breath).toBe(2);
  });

  it('fait perdre son tour à une créature en Crampe environ une fois sur quatre', () => {
    let cramps = 0;
    for (let seed = 0; seed < 1_000; seed += 1) {
      const state = battle(fighter('flamorce'), fighter('flamorce'), seed);
      activeFighter(state, 'a').status = { kind: 'cramp', turnsLeft: 3 };
      if (play(state, elan, elan).events.some((event) => event.kind === 'cramp')) cramps += 1;
    }
    expect(cramps / 1_000).toBeGreaterThan(0.2);
    expect(cramps / 1_000).toBeLessThan(0.3);
  });

  it('termine au bout de 15 tours, au plus haut % de PV restants', () => {
    const tank = (hp: number) =>
      fighter('flamorce', { stats: { hp, atk: 1, spd: 100, def: 1_000 } });
    const result = runQuickBattle(battle(tank(10_000), tank(5_000)), {
      a: 'aggressive',
      b: 'aggressive',
    });
    expect(result.state.turn).toBe(15);
    expect(result.state.outcome).toEqual({ winner: 'a', reason: 'turn-limit' });
  });

  it('donne la victoire à l’adversaire en cas d’abandon', () => {
    const { state, events } = play(
      battle(fighter('flamorce'), fighter('aquajet')),
      {
        kind: 'forfeit',
      },
      elan,
    );
    expect(state.outcome).toEqual({ winner: 'b', reason: 'forfeit' });
    expect(events.at(-1)).toMatchObject({ kind: 'end', winner: 'b' });
    expect(errorCode(() => play(state, elan, elan))).toBe(BattleErrorCode.Ended);
  });
});

describe('learnedMoves', () => {
  const creature = (speciesId: string, level: number, metrics = EMPTY_RUN_METRICS) => ({
    speciesId,
    xp: totalXpForLevel(level),
    trainingPoints: { hp: 0, atk: 0, spd: 0, def: 0 },
    metrics,
  });

  it('débloque la capacité de type au niveau 10', () => {
    expect(learnedMoves(creature('flamorce', 9))).toEqual(['elan']);
    expect(learnedMoves(creature('flamorce', 10))).toEqual(['elan', 'braise']);
  });

  it('apprend la capacité de soutien en courant', () => {
    const metrics = { ...EMPTY_RUN_METRICS, heatDistanceM: 6_000 };
    expect(learnedMoves(creature('flamorce', 1, metrics))).toEqual(['elan', 'echauffement']);
  });

  it('donne la signature après évolution, et d’emblée à un légendaire', () => {
    expect(learnedMoves(creature('pyrandre', 16))).toContain('fournaise');
    const legendary = learnedMoves(creature('gueparace', 1));
    expect(legendary).toContain('sprint-final');
  });
});
