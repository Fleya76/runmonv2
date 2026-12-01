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
  wildResult,
} from '@runmon/game-core';
import type { BattleActionDto, BattleResultDto } from '@runmon/contracts';

/** Ce que le serveur stocke d'un combat : assez pour le rejouer à l'identique. */
export interface BattleSetup {
  /**
   * `wild` : rencontre (capture possible) ; `siege` : contre le défenseur d'une zone ;
   * `duel` : contre l'équipe de défense d'un joueur, en ligue ; `assault` : assaut à
   * distance contre le défenseur d'une zone.
   */
  mode: 'wild' | 'siege' | 'duel' | 'assault';
  /** IA de l'adversaire (camp `b`). */
  opponentProfile: AiProfile;
  seed: number;
  rulesVersion: number;
  clearSky: boolean;
  teams: Record<Side, BattleTeamInput>;
  turns: readonly TurnActions[];
}

/** Bouton « Auto » : l'IA joue pour le joueur, en cherchant à mettre K.O. (puis capturer). */
export const PLAYER_AUTO_PROFILE: AiProfile = 'aggressive';

const IDLE_TIMEOUT_MS = RULES.battle.idleTimeoutS * 1000;

type SetupRules = Pick<BattleSetup, 'mode' | 'opponentProfile'>;

export function initialState(setup: BattleSetup): BattleState {
  const opponent = setup.teams.b.creatures[0];
  if (!opponent) throw new Error('Combat sans adversaire');
  return startBattle(setup.teams, setup.seed, setup.rulesVersion, {
    clearSky: setup.clearSky,
    capture:
      setup.mode === 'wild' ? { by: 'a', baseChance: captureBaseChance(opponent.speciesId) } : null,
  });
}

/**
 * Issue pour le joueur (camp `a`) d'un combat terminé. Siège : gagné, perdu,
 * ou abandonné ; une égalité aux PV ne prend rien au défenseur.
 */
export function battleResult(
  mode: BattleSetup['mode'],
  state: BattleState,
): BattleResultDto | null {
  const outcome = state.outcome;
  if (!outcome) return null;
  if (mode === 'wild') return wildResult(state);
  if (outcome.reason === 'forfeit' && outcome.winner === 'b') return 'fled';
  return outcome.winner === 'a' ? 'won' : 'lost';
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
  setup: SetupRules,
  state: BattleState,
  command: BattleActionDto,
): PlayedTurns {
  const opponent = setup.opponentProfile;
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
export function finishIdle(setup: SetupRules, state: BattleState): PlayedTurns {
  return playCommand(setup, state, { kind: 'auto' });
}

export function nextDeadline(now: Date): Date {
  return new Date(now.getTime() + IDLE_TIMEOUT_MS);
}

export function isExpired(expiresAt: Date | null, now: Date): boolean {
  return expiresAt !== null && expiresAt.getTime() <= now.getTime();
}

/** Modes dont la fin crédite des gains au grand livre (Foulées, XP « Partout »). */
export type RewardSource = 'duel' | 'assault';

/**
 * Clé des gains d'un duel ou d'un assaut au grand livre. Partagée par la feature
 * qui crédite (ligue, territoires) et par la lecture du combat, qui les additionne
 * par préfixe : `part` absent, la clé est ce préfixe.
 */
export function battleRewardKey(source: RewardSource, id: string, part = ''): string {
  return `${source}:${id}:${part}`;
}

/** Préfixe des gains d'un combat ; `null` pour un mode sans gain (rencontre, siège). */
export function rewardKeyPrefix(record: {
  duelId: string | null;
  assaultId: string | null;
}): string | null {
  if (record.duelId) return battleRewardKey('duel', record.duelId);
  if (record.assaultId) return battleRewardKey('assault', record.assaultId);
  return null;
}
