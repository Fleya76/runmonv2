import { describe, expect, it } from 'vitest';
import { ELEMENT_TYPES, type ElementType } from '../elements.js';
import { createRng } from '../rng.js';
import { RULES_VERSION } from '../rules.js';
import { SPECIES } from '../species.js';
import { computeStats, ZERO_STATS } from '../stats.js';
import { AI_PROFILES } from './ai.js';
import { startBattle } from './engine.js';
import { BASE_MOVE_ID, typeMovesOf } from './moves.js';
import { replayBattle, runQuickBattle } from './quick.js';
import { type BattleCreatureInput } from './state.js';

// Propriétés du moteur exigées par les specs (4.8), sur des combats IA contre IA.

const rng = createRng(2026);
const pickProfile = () => AI_PROFILES[rng.int(0, AI_PROFILES.length - 1)] ?? 'aggressive';
const wildSpecies = SPECIES.filter((species) => species.rarity !== 'legendary');

function fullMoves(type: ElementType): string[] {
  const moves = typeMovesOf(type);
  return [BASE_MOVE_ID, moves.type.id, moves.support.id, moves.signature.id];
}

function randomCreature(id: string): BattleCreatureInput {
  const species = wildSpecies[rng.int(0, wildSpecies.length - 1)] ?? wildSpecies[0];
  if (!species) throw new Error('Bestiaire vide');
  const level = rng.int(1, 50);
  return {
    id,
    speciesId: species.id,
    level,
    stats: computeStats(species.baseStats, level, ZERO_STATS),
    moves: fullMoves(species.type).slice(0, rng.int(1, 4)),
  };
}

describe('équilibre du combat (specs 4.8)', () => {
  it('même entrée, même journal : un combat stocké se rejoue à l’identique', () => {
    for (let i = 0; i < 50; i += 1) {
      const teams = {
        a: { creatures: [randomCreature('a1'), randomCreature('a2'), randomCreature('a3')] },
        b: { creatures: [randomCreature('b1'), randomCreature('b2'), randomCreature('b3')] },
      };
      const seed = rng.int(0, 2 ** 31);
      const profiles = { a: pickProfile(), b: pickProfile() };
      const first = runQuickBattle(startBattle(teams, seed, RULES_VERSION), profiles);
      const again = runQuickBattle(startBattle(teams, seed, RULES_VERSION), profiles);
      expect(again.events).toEqual(first.events);
      const replay = replayBattle(startBattle(teams, seed, RULES_VERSION), first.turns);
      expect(replay.events).toEqual(first.events);
      expect(replay.state).toEqual(first.state);
    }
  });

  it('à puissance égale, chaque camp gagne entre 45 et 55 % de 10 000 combats', () => {
    let winsA = 0;
    let decided = 0;
    for (let i = 0; i < 10_000; i += 1) {
      // Les deux camps alignent la même équipe : seul le camp change.
      const creatures = [randomCreature('x'), randomCreature('y'), randomCreature('z')];
      const result = runQuickBattle(
        startBattle({ a: { creatures }, b: { creatures } }, rng.int(0, 2 ** 31), RULES_VERSION),
        { a: pickProfile(), b: pickProfile() },
      );
      expect(result.state.turn).toBeLessThanOrEqual(15);
      const winner = result.state.outcome?.winner;
      if (winner) decided += 1;
      if (winner === 'a') winsA += 1;
    }
    const share = winsA / decided;
    expect(share).toBeGreaterThan(0.45);
    expect(share).toBeLessThan(0.55);
  });

  it('aucun type, avec ses capacités, ne gagne plus de 55 % à stats égales', () => {
    // Même stats et même Souffle pour tous : seuls le type et ses capacités changent.
    const stats = computeStats({ hp: 90, atk: 90, spd: 90, def: 90 }, 20, ZERO_STATS);
    const representative = (type: ElementType) => {
      const species = SPECIES.find((s) => s.type === type && s.baseStats.hp < 100);
      if (!species) throw new Error(`Pas d’espèce de type ${type} à moins de 100 PV de base`);
      return species.id;
    };
    const creature = (type: ElementType, id: string): BattleCreatureInput => ({
      id,
      speciesId: representative(type),
      level: 20,
      stats,
      moves: fullMoves(type),
    });

    const rates: Record<string, number> = {};
    for (const type of ELEMENT_TYPES) {
      let score = 0;
      let battles = 0;
      for (const opponent of ELEMENT_TYPES) {
        for (let i = 0; i < 100; i += 1) {
          const onA = i % 2 === 0;
          const mine = creature(type, 'mine');
          const theirs = creature(opponent, 'theirs');
          const result = runQuickBattle(
            startBattle(
              { a: { creatures: [onA ? mine : theirs] }, b: { creatures: [onA ? theirs : mine] } },
              rng.int(0, 2 ** 31),
              RULES_VERSION,
            ),
            { a: pickProfile(), b: pickProfile() },
          );
          const winner = result.state.outcome?.winner;
          battles += 1;
          if (winner === null) score += 0.5;
          else if (winner === (onA ? 'a' : 'b')) score += 1;
        }
      }
      rates[type] = score / battles;
    }
    for (const rate of Object.values(rates)) expect(rate).toBeLessThanOrEqual(0.55);
  });
});
