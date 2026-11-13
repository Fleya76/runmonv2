import { EMPTY_RUN_METRICS } from '../activity/run-context.js';
import { RULES, RULES_VERSION } from '../rules.js';
import { getSpecies } from '../species.js';
import { computeStats, ZERO_STATS } from '../stats.js';
import { totalXpForLevel } from '../xp.js';
import { type AiProfile } from './ai.js';
import { startBattle } from './engine.js';
import { learnedMoves } from './moves.js';
import { type BattleCreatureInput, type BattleState } from './state.js';

/** Identifiant de la créature sauvage dans le combat (elle n'existe pas encore en base). */
export const WILD_CREATURE_ID = 'wild';

/** La créature sauvage se bat sans réfléchir : toujours sa capacité la plus forte. */
export const WILD_AI_PROFILE: AiProfile = 'aggressive';

/**
 * Créature sauvage du même niveau que la créature du joueur, sans points
 * d'entraînement ni capacité de soutien : le dresseur garde l'avantage de ses
 * sorties, sans que la rencontre soit gagnée d'avance.
 */
export function wildCreature(speciesId: string, level: number): BattleCreatureInput {
  const species = getSpecies(speciesId);
  const clamped = Math.min(RULES.maxLevel, Math.max(1, Math.round(level)));
  return {
    id: WILD_CREATURE_ID,
    speciesId,
    level: clamped,
    stats: computeStats(species.baseStats, clamped, ZERO_STATS),
    moves: learnedMoves({
      speciesId,
      xp: totalXpForLevel(clamped),
      trainingPoints: ZERO_STATS,
      metrics: EMPTY_RUN_METRICS,
    }),
  };
}

export function captureBaseChance(speciesId: string): number {
  return RULES.capture.baseChance[getSpecies(speciesId).rarity];
}

/**
 * Rencontre sauvage (specs 4.2) : 1 contre 1, la créature du joueur (camp `a`)
 * contre la créature rencontrée (camp `b`), que le joueur peut tenter de capturer.
 */
export function startWildBattle(input: {
  player: BattleCreatureInput;
  wildSpeciesId: string;
  seed: number;
  clearSky?: boolean;
}): BattleState {
  return startBattle(
    {
      a: { creatures: [input.player] },
      b: { creatures: [wildCreature(input.wildSpeciesId, input.player.level)] },
    },
    input.seed,
    RULES_VERSION,
    {
      clearSky: input.clearSky === true,
      capture: { by: 'a', baseChance: captureBaseChance(input.wildSpeciesId) },
    },
  );
}

/**
 * Issue d'une rencontre, du point de vue du joueur : capturée, échappée
 * (combat gagné mais capture ratée), perdue, ou fuite du joueur. `null` tant
 * que le combat continue.
 */
export type WildResult = 'captured' | 'escaped' | 'lost' | 'fled';

export function wildResult(state: BattleState): WildResult | null {
  const outcome = state.outcome;
  if (!outcome) return null;
  if (state.capture?.captured === true) return 'captured';
  if (outcome.reason === 'forfeit' && outcome.winner === 'b') return 'fled';
  return outcome.winner === 'a' ? 'escaped' : 'lost';
}
