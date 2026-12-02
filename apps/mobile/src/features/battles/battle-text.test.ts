import type { Battle, BattleFighterDto } from '@runmon/contracts';
import { describe, expect, it } from 'vitest';
import {
  benchOf,
  describeEvent,
  fighterName,
  journalTurns,
  lastTurnLines,
  moveMatchup,
  resultMessage,
} from './battle-text';

function fighter(speciesId: string): BattleFighterDto {
  return {
    creatureId: null,
    speciesId,
    level: 5,
    hp: 50,
    maxHp: 60,
    breath: 4,
    maxBreath: 4,
    status: null,
    stages: { atk: 0, def: 0, spd: 0 },
    moves: ['elan'],
  };
}

const battle: Battle = {
  id: '0190f6c2-0000-7000-8000-000000000001',
  mode: 'wild',
  perspective: 'owner',
  dropId: null,
  siegeId: null,
  duelId: null,
  assaultId: null,
  status: 'active',
  step: 1,
  turn: 1,
  expecting: 'action',
  sides: {
    a: { active: 0, fighters: [fighter('flamorce')] },
    b: { active: 0, fighters: [fighter('gouttard')] },
  },
  captureChance: 0.5,
  result: null,
  events: [
    { kind: 'move', turn: 1, side: 'a', fighter: 0, move: 'elan' },
    {
      kind: 'damage',
      turn: 1,
      side: 'b',
      fighter: 0,
      amount: 9,
      hpAfter: 51,
      source: 'move',
      crit: true,
      effectiveness: 0.75,
    },
    { kind: 'move', turn: 2, side: 'b', fighter: 0, move: 'averse' },
    { kind: 'status', turn: 2, side: 'a', fighter: 0, status: 'soaked' },
    { kind: 'capture', turn: 2, side: 'a', chance: 0.62, success: false },
    { kind: 'end', turn: 2, winner: 'a', reason: 'ko' },
  ],
  expiresAt: null,
  createdAt: '2026-11-13T18:00:00.000Z',
  finishedAt: null,
  rewards: null,
  arena: null,
};

describe('journal du combat', () => {
  it('nomme les créatures, l’adversaire étant sauvage', () => {
    expect(fighterName(battle, 'a', 0)).toBe('Flamorce');
    expect(fighterName(battle, 'b', 0)).toBe('Gouttard sauvage');
  });

  it('raconte les capacités, dégâts, statuts et captures', () => {
    const [move, damage, , status, capture, end] = battle.events;
    expect(move && describeEvent(battle, move)).toBe('Flamorce utilise Élan.');
    expect(damage && describeEvent(battle, damage)).toBe(
      'Coup critique ! Ce n’est pas très efficace. Gouttard sauvage perd 9 PV.',
    );
    expect(status && describeEvent(battle, status)).toBe('Flamorce est trempé.');
    expect(capture && describeEvent(battle, capture)).toBe(
      'Gouttard sauvage se libère (62 % de chances).',
    );
    expect(end && describeEvent(battle, end)).toBeNull();
  });

  it('ne garde que les phrases du dernier tour', () => {
    expect(lastTurnLines(battle)).toEqual([
      'Gouttard sauvage utilise Averse.',
      'Flamorce est trempé.',
      'Gouttard sauvage se libère (62 % de chances).',
    ]);
  });
});

describe('siège revu par le défenseur', () => {
  const defended: Battle = {
    ...battle,
    mode: 'siege',
    perspective: 'defender',
    status: 'finished',
    expecting: null,
    captureChance: 0,
  };

  it('appelle l’adversaire « assaillant »', () => {
    expect(fighterName(defended, 'b', 0)).toBe('Gouttard (assaillant)');
  });

  it('annonce l’issue du point de vue du défenseur', () => {
    expect(resultMessage({ ...defended, result: 'won' }, 'Gouttard')).toBe(
      'Défense réussie : la zone est protégée pendant 6 h.',
    );
    expect(resultMessage({ ...defended, result: 'lost' }, 'Gouttard')).toBe(
      'Gouttard a pris les hexagones traversés.',
    );
  });
});

describe('duel de ligue', () => {
  const duel: Battle = {
    ...battle,
    mode: 'duel',
    sides: {
      a: { active: 0, fighters: [fighter('flamorce'), fighter('piaflet'), fighter('gouttard')] },
      b: { active: 0, fighters: [fighter('gouttard')] },
    },
  };

  it('nomme l’adversaire et annonce l’issue', () => {
    expect(fighterName(duel, 'b', 0)).toBe('Gouttard (adverse)');
    expect(resultMessage({ ...duel, result: 'won' }, 'Gouttard')).toBe(
      'Victoire ! Votre classement monte.',
    );
    expect(resultMessage({ ...duel, perspective: 'defender', result: 'won' }, 'Gouttard')).toBe(
      'Votre équipe de défense a tenu.',
    );
  });

  it('liste les créatures encore debout qui ne combattent pas', () => {
    const benched = benchOf(duel);
    expect(benched.map((item) => item.index)).toEqual([1, 2]);
    expect(benched[0]).toMatchObject({ hp: 50, maxHp: 60 });
    const second = duel.sides.a.fighters[1];
    if (!second) throw new Error('créature attendue');
    const hurt: Battle = {
      ...duel,
      sides: {
        ...duel.sides,
        a: {
          active: 2,
          fighters: [fighter('flamorce'), { ...second, hp: 0 }, fighter('gouttard')],
        },
      },
    };
    expect(benchOf(hurt).map((item) => item.index)).toEqual([0]);
  });
});

describe('journalTurns', () => {
  it('regroupe les phrases du combat par tour', () => {
    const turns = journalTurns(battle);
    expect(turns.map((turn) => turn.turn)).toEqual([...new Set(turns.map((turn) => turn.turn))]);
    expect(turns.flatMap((turn) => turn.lines)).toEqual(
      battle.events.map((event) => describeEvent(battle, event)).filter((line) => line !== null),
    );
  });
});

describe('moveMatchup', () => {
  // Flamorce (Feu) contre Gouttard (Eau) : le Feu est résisté par l'Eau.
  it('compare le type de la capacité à celui de l’adversaire', () => {
    expect(moveMatchup(battle, 'elan')).toBe('weak');
    const reversed: Battle = {
      ...battle,
      sides: { a: battle.sides.b, b: battle.sides.a },
    };
    expect(moveMatchup(reversed, 'elan')).toBe('strong');
  });

  it('ne juge pas une capacité de soutien', () => {
    expect(moveMatchup(battle, 'hydratation')).toBeNull();
  });
});
