import type { Battle, BattleFighterDto } from '@runmon/contracts';
import { describe, expect, it } from 'vitest';
import { describeEvent, fighterName, lastTurnLines, resultMessage } from './battle-text';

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
      'Gouttard a pris les cellules traversées.',
    );
  });
});
