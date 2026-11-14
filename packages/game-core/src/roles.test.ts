import { describe, expect, it } from 'vitest';
import { startBattle } from './battle/engine.js';
import { expectedDamage } from './battle/engine.js';
import { BASE_MOVE_ID, findMove } from './battle/moves.js';
import { type BattleCreatureInput } from './battle/state.js';
import { ROLES, roleDamageFactor, roleOf, type RoleSituation, specialtyOf } from './roles.js';
import { SPECIES } from './species.js';
import { computeStats, ZERO_STATS } from './stats.js';

const fresh = (role: RoleSituation['role']): RoleSituation => ({
  role,
  hpShare: 1,
  justEntered: false,
});

describe('rôles', () => {
  it('donne un rôle à chaque espèce, et les quatre rôles existent dans le Bestiaire', () => {
    const roles = new Set(SPECIES.map((species) => roleOf(species.id)));
    expect([...roles].sort()).toEqual([...ROLES].sort());
  });

  it('Frappeur : +10 % de dégâts au-dessus de la moitié des PV', () => {
    expect(roleDamageFactor(fresh('striker'), fresh('striker'))).toBeCloseTo(1.1);
    expect(roleDamageFactor({ ...fresh('striker'), hpShare: 0.5 }, fresh('striker'))).toBe(1);
  });

  it('Éclaireur : +15 % le tour où il entre', () => {
    expect(roleDamageFactor({ ...fresh('scout'), justEntered: true }, fresh('scout'))).toBeCloseTo(
      1.15,
    );
    expect(roleDamageFactor(fresh('scout'), fresh('scout'))).toBe(1);
  });

  it('Rempart et Gardien réduisent les dégâts reçus', () => {
    expect(roleDamageFactor(fresh('scout'), { ...fresh('bulwark'), hpShare: 0.4 })).toBeCloseTo(
      0.9,
    );
    expect(
      roleDamageFactor(fresh('scout'), { ...fresh('guardian'), justEntered: true }),
    ).toBeCloseTo(0.85);
    expect(roleDamageFactor(fresh('scout'), fresh('bulwark'))).toBe(1);
  });
});

describe('rôles dans le moteur', () => {
  const striker = SPECIES.find((species) => species.strongStat === 'atk' && species.stage === 1);
  const move = findMove(BASE_MOVE_ID);
  if (!striker || !move) throw new Error('données de test absentes');
  const creature = (id: string): BattleCreatureInput => ({
    id,
    speciesId: striker.id,
    level: 20,
    stats: computeStats(striker.baseStats, 20, ZERO_STATS),
    moves: [BASE_MOVE_ID],
  });
  const teams = { a: { creatures: [creature('a')] }, b: { creatures: [creature('b')] } };

  it('s’applique à partir des règles v4, pas aux combats plus anciens', () => {
    const before = expectedDamage(startBattle(teams, 1, 3), 'a', move);
    const after = expectedDamage(startBattle(teams, 1, 4), 'a', move);
    expect(after / before).toBeCloseTo(1.1);
  });
});

describe('specialtyOf', () => {
  it('reconnaît la stat la plus entraînée quand elle domine', () => {
    expect(specialtyOf({ trainingPoints: { hp: 2, atk: 14, spd: 2, def: 2 } })).toBe('climber');
    expect(specialtyOf({ trainingPoints: { hp: 12, atk: 2, spd: 2, def: 4 } })).toBe('endurance');
    expect(specialtyOf({ trainingPoints: { hp: 1, atk: 1, spd: 9, def: 1 } })).toBe('sprinter');
  });

  it('ne donne rien sans assez de points ou sans dominante nette', () => {
    expect(specialtyOf({ trainingPoints: { hp: 3, atk: 3, spd: 0, def: 0 } })).toBeNull();
    expect(specialtyOf({ trainingPoints: { hp: 5, atk: 5, spd: 5, def: 5 } })).toBeNull();
  });
});
