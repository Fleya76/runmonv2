import type { Battle, BattleFighterDto } from '@runmon/contracts';
import { describe, expect, it } from 'vitest';
import { coachTip, defeatTip } from './battle-coach';

function fighter(speciesId: string, overrides: Partial<BattleFighterDto> = {}): BattleFighterDto {
  return {
    creatureId: null,
    speciesId,
    level: 5,
    hp: 60,
    maxHp: 60,
    breath: 2,
    maxBreath: 4,
    status: null,
    stages: { atk: 0, def: 0, spd: 0 },
    moves: ['elan'],
    ...overrides,
  };
}

function battle(
  a: BattleFighterDto[],
  b: BattleFighterDto[],
  overrides: Partial<Battle> = {},
): Battle {
  return {
    id: '0190f6c2-0000-7000-8000-000000000001',
    mode: 'duel',
    perspective: 'owner',
    dropId: null,
    siegeId: null,
    duelId: null,
    assaultId: null,
    status: 'active',
    step: 1,
    turn: 1,
    expecting: 'action',
    sides: { a: { active: 0, fighters: a }, b: { active: 0, fighters: b } },
    captureChance: 0,
    result: null,
    events: [],
    expiresAt: null,
    createdAt: '2026-11-13T18:00:00.000Z',
    finishedAt: null,
    rewards: null,
    arena: null,
    ...overrides,
  };
}

// Types : flamorce Feu, aquajet Eau, florace Plante. L'Eau est efficace contre le Feu.
describe('coachTip', () => {
  it('montre la capacité efficace contre le type adverse', () => {
    const tip = coachTip(
      battle([fighter('aquajet', { moves: ['elan', 'averse'] })], [fighter('flamorce')]),
    );
    expect(tip).toContain('Averse est efficace contre le type Feu');
  });

  it('rappelle le Souffle quand la capacité forte est trop chère', () => {
    const tip = coachTip(
      battle(
        [fighter('flamorce', { breath: 1, moves: ['elan', 'fournaise'] })],
        // Le Feu est résisté par l'Eau : aucune capacité efficace à conseiller.
        [fighter('aquajet')],
      ),
    );
    expect(tip).toContain('coûte 4 de Souffle, vous en avez 1');
  });

  it('suggère un remplaçant de type efficace après un K.O.', () => {
    const tip = coachTip(
      battle([fighter('florace', { hp: 0 }), fighter('aquajet')], [fighter('flamorce')], {
        expecting: 'replace',
      }),
    );
    expect(tip).toBe('Envoyez Aquajet : son type est efficace contre Feu.');
  });

  it('pousse à capturer une créature sauvage affaiblie', () => {
    const tip = coachTip(
      battle([fighter('aquajet')], [fighter('florace')], { mode: 'wild', captureChance: 0.62 }),
    );
    expect(tip).toContain('62 % de chances de la capturer');
  });

  it('propose de mettre à l’abri une créature à bout de forces', () => {
    const tip = coachTip(
      battle([fighter('aquajet', { hp: 10 }), fighter('florace')], [fighter('flamorce')]),
    );
    expect(tip).toContain('Changer de créature prend le tour');
  });

  it('présente le rôle adverse au premier tour, et se tait sinon', () => {
    const first = coachTip(battle([fighter('aquajet')], [fighter('aquajet')], { turn: 0 }));
    expect(first).toMatch(/^Votre adversaire est un \S+ : /);
    expect(coachTip(battle([fighter('aquajet')], [fighter('aquajet')], { turn: 4 }))).toBeNull();
    expect(
      coachTip(battle([fighter('aquajet')], [fighter('flamorce')], { status: 'finished' })),
    ).toBeNull();
  });
});

describe('defeatTip', () => {
  const finished = { status: 'finished', expecting: null } as const;

  it('nomme les types qui auraient frappé plus fort', () => {
    const tip = defeatTip(
      battle([fighter('florace', { hp: 0 })], [fighter('flamorce')], {
        ...finished,
        result: 'lost',
      }),
    );
    expect(tip).toBe(
      'Flamorce est de type Feu. Une créature de type Eau ou Terre frapperait plus fort.',
    );
  });

  it('se tait après une victoire ou pendant le combat', () => {
    expect(
      defeatTip(
        battle([fighter('aquajet')], [fighter('flamorce')], { ...finished, result: 'won' }),
      ),
    ).toBeNull();
    expect(defeatTip(battle([fighter('aquajet')], [fighter('flamorce')]))).toBeNull();
  });
});
