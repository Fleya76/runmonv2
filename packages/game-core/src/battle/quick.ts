import { RULES } from '../rules.js';
import { type AiProfile, chooseAiAction } from './ai.js';
import { applyTurn } from './engine.js';
import { type BattleAction, type BattleEvent, type BattleState, type Side } from './state.js';

/** Actions d'un tour, telles que stockées dans le journal d'un combat. */
export interface TurnActions {
  a: BattleAction | null;
  b: BattleAction | null;
}

export interface BattleRun {
  state: BattleState;
  events: BattleEvent[];
  turns: TurnActions[];
}

/**
 * Borne de sécurité : 15 tours, plus un remplacement par créature K.O. Un
 * combat qui la dépasserait trahit un bug du moteur, pas une partie longue.
 */
const MAX_STEPS = RULES.battle.maxTurns + 2 * RULES.team.max + 1;

/**
 * Combat rapide (specs 4.8) : `applyTurn` en boucle, l'IA jouant pour les deux
 * camps, jusqu'à la fin. Sert aussi à terminer un combat abandonné en cours.
 */
export function runQuickBattle(state: BattleState, profiles: Record<Side, AiProfile>): BattleRun {
  let current = state;
  const events: BattleEvent[] = [];
  const turns: TurnActions[] = [];
  for (let step = 0; current.outcome === null; step += 1) {
    if (step >= MAX_STEPS) throw new Error('Combat rapide sans fin : borne de tours dépassée');
    const actions: TurnActions = {
      a: chooseAiAction(current, 'a', profiles.a),
      b: chooseAiAction(current, 'b', profiles.b),
    };
    const result = applyTurn(current, actions.a, actions.b);
    current = result.state;
    events.push(...result.events);
    turns.push(actions);
  }
  return { state: current, events, turns };
}

/** Rejoue un combat stocké : même état de départ et mêmes actions donnent le même journal. */
export function replayBattle(initial: BattleState, turns: readonly TurnActions[]): BattleRun {
  let current = initial;
  const events: BattleEvent[] = [];
  for (const actions of turns) {
    const result = applyTurn(current, actions.a, actions.b);
    current = result.state;
    events.push(...result.events);
  }
  return { state: current, events, turns: [...turns] };
}
