import { type ElementType } from '../elements.js';
import { type Stats } from '../stats.js';
import { type StageStat, type StatusKind } from './moves.js';

export const SIDES = ['a', 'b'] as const;
export type Side = (typeof SIDES)[number];

export function otherSide(side: Side): Side {
  return side === 'a' ? 'b' : 'a';
}

/** Postures du combat rapide (specs 4.6) ; sans effet en tour par tour. */
export const POSTURES = ['offensive', 'defensive', 'balanced'] as const;
export type Posture = (typeof POSTURES)[number];

/** Créature engagée dans un combat, telle que le serveur la décrit au départ. */
export interface BattleCreatureInput {
  id: string;
  speciesId: string;
  level: number;
  /** Stats effectives (niveau et points d'entraînement compris). */
  stats: Stats;
  /** Capacités connues, attaque de base comprise. */
  moves: readonly string[];
}

export interface BattleTeamInput {
  creatures: readonly BattleCreatureInput[];
  posture?: Posture | null;
}

/** Rencontre sauvage : le camp `by` peut tenter de capturer la créature adverse. */
export interface CaptureRule {
  by: Side;
  /** Chance de base, avant le bonus de PV perdus. */
  baseChance: number;
}

export interface BattleOptions {
  /** Temps clair : Photosynthèse soigne davantage. */
  clearSky?: boolean;
  capture?: CaptureRule | null;
}

export interface FighterState {
  id: string;
  speciesId: string;
  type: ElementType;
  level: number;
  stats: Stats;
  maxHp: number;
  hp: number;
  maxBreath: number;
  breath: number;
  moves: string[];
  status: { kind: StatusKind; turnsLeft: number } | null;
  stages: Record<StageStat, number>;
  dodgeBonus: { bonus: number; turnsLeft: number } | null;
}

export interface SideState {
  fighters: FighterState[];
  /** Index de la créature en jeu. */
  active: number;
  /** Tour (nombre de tours joués) auquel la créature en jeu est entrée. */
  activeSince: number;
  posture: Posture | null;
}

export type BattleEndReason = 'ko' | 'forfeit' | 'turn-limit' | 'capture';

export interface BattleOutcome {
  /** `null` : égalité. */
  winner: Side | null;
  reason: BattleEndReason;
}

/**
 * Ce que le moteur attend de chaque camp : une action de tour, le
 * remplacement d'une créature K.O., ou rien.
 */
export type Expectation = 'action' | 'replace' | null;

/** État complet d'un combat : sérialisable en JSON, stocké entre deux tours. */
export interface BattleState {
  rulesVersion: number;
  seed: number;
  /** État du générateur aléatoire, pour reprendre la suite au tour suivant. */
  rngState: number;
  /** Nombre de tours joués. */
  turn: number;
  clearSky: boolean;
  sides: Record<Side, SideState>;
  expecting: Record<Side, Expectation>;
  outcome: BattleOutcome | null;
  /** Rencontre sauvage ; `captured` vaut `null` tant que la capture n'est pas tranchée. */
  capture: (CaptureRule & { captured: boolean | null }) | null;
}

export type BattleAction =
  | { kind: 'move'; move: string }
  /** Change de créature : coûte le tour, sauf pour remplacer une créature K.O. */
  | { kind: 'switch'; to: number }
  /** Rencontre sauvage : tente la capture, à la place d'une capacité. */
  | { kind: 'capture' }
  | { kind: 'forfeit' };

/** Évènement du journal, sans son numéro de tour. */
export type BattleEventPayload =
  | { kind: 'switch'; side: Side; from: number; to: number; replacement: boolean }
  | { kind: 'move'; side: Side; fighter: number; move: string }
  | { kind: 'cramp'; side: Side; fighter: number }
  | { kind: 'dodge'; side: Side; fighter: number }
  | {
      kind: 'damage';
      side: Side;
      fighter: number;
      amount: number;
      hpAfter: number;
      source: 'move' | 'burn';
      crit: boolean;
      /** Multiplicateur de type (1,3 efficace, 0,75 résisté, 1 sinon). */
      effectiveness: number;
    }
  | { kind: 'heal'; side: Side; fighter: number; amount: number; hpAfter: number }
  | { kind: 'stage'; side: Side; fighter: number; stat: StageStat; delta: number; stage: number }
  | { kind: 'status'; side: Side; fighter: number; status: StatusKind }
  | { kind: 'status-end'; side: Side; fighter: number; status: StatusKind }
  | { kind: 'breath'; side: Side; fighter: number; amount: number; breathAfter: number }
  | { kind: 'dodge-up'; side: Side; fighter: number; turns: number }
  | { kind: 'ko'; side: Side; fighter: number }
  | { kind: 'capture'; side: Side; chance: number; success: boolean }
  | { kind: 'forfeit'; side: Side }
  | { kind: 'end'; winner: Side | null; reason: BattleEndReason };

/** Évènement du journal d'un combat : ce que le client anime et ce que le rejeu reproduit. */
export type BattleEvent = BattleEventPayload & { turn: number };

export const BattleErrorCode = {
  Ended: 'BATTLE_ENDED',
  ActionRequired: 'BATTLE_ACTION_REQUIRED',
  ActionNotExpected: 'BATTLE_ACTION_NOT_EXPECTED',
  ReplacementRequired: 'BATTLE_REPLACEMENT_REQUIRED',
  UnknownMove: 'BATTLE_UNKNOWN_MOVE',
  NotEnoughBreath: 'BATTLE_NOT_ENOUGH_BREATH',
  InvalidSwitch: 'BATTLE_INVALID_SWITCH',
  CaptureNotAllowed: 'BATTLE_CAPTURE_NOT_ALLOWED',
} as const;
export type BattleErrorCode = (typeof BattleErrorCode)[keyof typeof BattleErrorCode];

/** Action refusée par les règles : le serveur la traduit en erreur 4xx avec ce code. */
export class BattleRuleError extends Error {
  constructor(
    readonly code: BattleErrorCode,
    readonly side: Side,
  ) {
    super(`Action refusée pour le camp ${side} : ${code}`);
    this.name = 'BattleRuleError';
  }
}
