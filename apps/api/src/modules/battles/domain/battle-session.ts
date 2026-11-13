import {
  type AiProfile,
  applyTurn,
  type BattleAction,
  type BattleEvent,
  type BattleRun,
  type BattleState,
  type BattleTeamInput,
  captureBaseChance,
  chooseAiAction,
  replayBattle,
  RULES,
  runQuickBattle,
  type Side,
  startBattle,
  type TurnActions,
  WILD_AI_PROFILE,
} from '@runmon/game-core';
import type { BattleActionDto } from '@runmon/contracts';

/** Ce que le serveur stocke d'un combat : assez pour le rejouer à l'identique. */
export interface BattleSetup {
  mode: 'wild';
  seed: number;
  rulesVersion: number;
  clearSky: boolean;
  teams: Record<Side, BattleTeamInput>;
  turns: readonly TurnActions[];
}

/** Bouton « Auto » : l'IA joue pour le joueur, en cherchant à mettre K.O. (puis capturer). */
export const PLAYER_AUTO_PROFILE: AiProfile = 'aggressive';

const IDLE_TIMEOUT_MS = RULES.battle.idleTimeoutS * 1000;

function opponentProfile(setup: Pick<BattleSetup, 'mode'>): AiProfile {
  return setup.mode === 'wild' ? WILD_AI_PROFILE : 'aggressive';
}

export function initialState(setup: BattleSetup): BattleState {
  const wild = setup.teams.b.creatures[0];
  if (!wild) throw new Error('Combat sans adversaire');
  return startBattle(setup.teams, setup.seed, setup.rulesVersion, {
    clearSky: setup.clearSky,
    capture: { by: 'a', baseChance: captureBaseChance(wild.speciesId) },
  });
}

/** État courant et journal complet, rejoués depuis la graine et les actions stockées. */
export function replay(setup: BattleSetup): BattleRun {
  return replayBattle(initialState(setup), setup.turns);
}

export interface PlayedTurns {
  turns: TurnActions[];
  state: BattleState;
  events: BattleEvent[];
}

/**
 * Joue une commande du joueur : l'IA adverse choisit son action sans connaître
 * celle du joueur, puis le moteur résout le tour. « Auto » termine le combat en
 * combat rapide. Lève `BattleRuleError` si l'action est refusée par les règles.
 */
export function playCommand(
  setup: Pick<BattleSetup, 'mode'>,
  state: BattleState,
  command: BattleActionDto,
): PlayedTurns {
  const opponent = opponentProfile(setup);
  if (command.kind === 'auto') {
    const run = runQuickBattle(state, { a: PLAYER_AUTO_PROFILE, b: opponent });
    return { turns: run.turns, state: run.state, events: run.events };
  }
  const action: BattleAction = command.kind === 'flee' ? { kind: 'forfeit' } : command;
  const actions: TurnActions = { a: action, b: chooseAiAction(state, 'b', opponent) };
  const result = applyTurn(state, actions.a, actions.b);
  return { turns: [actions], state: result.state, events: result.events };
}

/** Fin d'un combat abandonné : combat rapide à partir de l'état courant (specs 4.5). */
export function finishIdle(setup: Pick<BattleSetup, 'mode'>, state: BattleState): PlayedTurns {
  return playCommand(setup, state, { kind: 'auto' });
}

export function nextDeadline(now: Date): Date {
  return new Date(now.getTime() + IDLE_TIMEOUT_MS);
}

export function isExpired(expiresAt: Date | null, now: Date): boolean {
  return expiresAt !== null && expiresAt.getTime() <= now.getTime();
}
