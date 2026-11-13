import { type ElementType, typeMultiplier } from '../elements.js';
import { RULES } from '../rules.js';
import { activeFighter, expectedDamage, validateAction } from './engine.js';
import { getMove, type MoveDefinition } from './moves.js';
import {
  type BattleAction,
  type BattleState,
  type FighterState,
  otherSide,
  type Side,
} from './state.js';

/** Profils d'IA du défenseur (specs 4.5). */
export const AI_PROFILES = ['aggressive', 'attrition', 'counter'] as const;
export type AiProfile = (typeof AI_PROFILES)[number];

export const AI_PROFILE_LABELS: Record<AiProfile, { name: string; description: string }> = {
  aggressive: { name: 'Agressif', description: 'Utilise la capacité la plus forte disponible.' },
  attrition: {
    name: 'Usure',
    description: 'Statuts et soins d’abord, attaque quand l’adversaire est affaibli.',
  },
  counter: {
    name: 'Contre-type',
    description: 'Change vers la créature avantagée par la table des types, puis attaque.',
  },
};

/** Avantage de type de `mine` sur `theirs` : positif si favorable. */
export function matchupScore(mine: ElementType, theirs: ElementType): number {
  return typeMultiplier(mine, theirs) - typeMultiplier(theirs, mine);
}

function affordableMoves(state: BattleState, side: Side): MoveDefinition[] {
  return activeFighter(state, side)
    .moves.map(getMove)
    .filter((move) => validateAction(state, side, { kind: 'move', move: move.id }) === null);
}

function hpRatio(fighter: FighterState): number {
  return fighter.hp / fighter.maxHp;
}

/** Valeur d'une attaque : dégâts attendus, critiques compris. */
function attackValue(state: BattleState, side: Side, move: MoveDefinition): number {
  const critBonus = move.critChance * (RULES.battle.critMultiplier - 1);
  return expectedDamage(state, side, move) * (1 + critBonus);
}

function strongestAttack(state: BattleState, side: Side): BattleAction {
  const attacks = affordableMoves(state, side).filter((move) => move.power > 0);
  let best: MoveDefinition | undefined;
  let bestValue = -1;
  for (const move of attacks) {
    const value = attackValue(state, side, move);
    if (value > bestValue) {
      best = move;
      bestValue = value;
    }
  }
  // L'attaque de base est toujours disponible (coût nul).
  return { kind: 'move', move: best?.id ?? 'elan' };
}

/** Meilleure créature du banc contre la créature adverse en jeu, ou `null`. */
function bestBenched(state: BattleState, side: Side): { index: number; score: number } | null {
  const foe = activeFighter(state, otherSide(side));
  const sideState = state.sides[side];
  let best: { index: number; score: number; hp: number } | null = null;
  for (const [index, fighter] of sideState.fighters.entries()) {
    if (index === sideState.active || fighter.hp <= 0) continue;
    const score = matchupScore(fighter.type, foe.type);
    const hp = hpRatio(fighter);
    if (!best || score > best.score || (score === best.score && hp > best.hp)) {
      best = { index, score, hp };
    }
  }
  return best;
}

function supportAction(state: BattleState, side: Side): BattleAction | null {
  const me = activeFighter(state, side);
  const foe = activeFighter(state, otherSide(side));
  const supports = affordableMoves(state, side).filter((move) => move.power === 0);
  for (const move of supports) {
    for (const effect of move.effects) {
      if (effect.kind === 'heal' && hpRatio(me) < 0.5) return { kind: 'move', move: move.id };
      if (effect.kind === 'stage' && effect.delta > 0 && me.stages[effect.stat] < 1) {
        return { kind: 'move', move: move.id };
      }
      if (effect.kind === 'dodge' && me.dodgeBonus === null) return { kind: 'move', move: move.id };
      if (effect.kind === 'breath' && me.breath + effect.amount <= me.maxBreath) {
        return { kind: 'move', move: move.id };
      }
    }
  }
  if (foe.status === null) {
    const inflicting = affordableMoves(state, side).find((move) =>
      move.effects.some((effect) => effect.kind === 'inflict'),
    );
    if (inflicting) return { kind: 'move', move: inflicting.id };
  }
  return null;
}

/**
 * Action choisie par l'IA (specs 4.5) : fonction pure et déterministe de
 * l'état, sans connaître l'action adverse du tour. `null` quand le camp n'a
 * rien à jouer (l'adversaire remplace une créature K.O.).
 */
export function chooseAiAction(
  state: BattleState,
  side: Side,
  profile: AiProfile,
): BattleAction | null {
  const expected = state.expecting[side];
  if (state.outcome || expected === null) return null;

  if (expected === 'replace') {
    const best = bestBenched(state, side);
    if (!best) throw new Error(`Aucune créature de remplacement pour le camp ${side}`);
    return { kind: 'switch', to: best.index };
  }

  const me = activeFighter(state, side);
  const foe = activeFighter(state, otherSide(side));

  if (profile === 'counter') {
    const current = matchupScore(me.type, foe.type);
    const best = bestBenched(state, side);
    // Pas deux changements de suite : une créature qui vient d'entrer reste au moins un tour.
    const settled = state.turn === 0 || state.sides[side].activeSince < state.turn;
    if (best && settled && current < 0 && best.score > current && hpRatio(me) > 0.25) {
      return { kind: 'switch', to: best.index };
    }
  }

  if (profile === 'attrition' && hpRatio(foe) > 0.5) {
    const support = supportAction(state, side);
    if (support) return support;
  }

  if (profile === 'attrition' && hpRatio(me) < 0.4) {
    const healing = affordableMoves(state, side).find((move) =>
      move.effects.some((effect) => effect.kind === 'heal'),
    );
    if (healing) return { kind: 'move', move: healing.id };
  }

  return strongestAttack(state, side);
}
