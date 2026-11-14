import { type CreatureState, creatureLevel, creatureStats } from '../creature.js';
import { type ElementType, typeMultiplier } from '../elements.js';
import { createRng, type Rng } from '../rng.js';
import { roleDamageFactor, roleOf } from '../roles.js';
import { RULES, RULES_VERSION } from '../rules.js';
import { getSpecies } from '../species.js';
import {
  BASE_MOVE_ID,
  findMove,
  getMove,
  learnedMoves,
  type MoveDefinition,
  type StageStat,
  STATUS_EFFECTS,
  STATUS_RULES,
} from './moves.js';
import {
  type BattleAction,
  type BattleCreatureInput,
  type BattleErrorCode,
  BattleErrorCode as ErrorCode,
  type BattleEvent,
  type BattleEventPayload,
  type BattleOptions,
  type BattleOutcome,
  BattleRuleError,
  type BattleState,
  type BattleTeamInput,
  type FighterState,
  otherSide,
  type Posture,
  type Side,
  SIDES,
  type SideState,
} from './state.js';

const B = RULES.battle;

/** Décrit une créature du joueur pour le moteur : stats effectives et capacités apprises. */
export function battleCreature(id: string, creature: CreatureState): BattleCreatureInput {
  return {
    id,
    speciesId: creature.speciesId,
    level: creatureLevel(creature),
    stats: creatureStats(creature),
    moves: learnedMoves(creature),
  };
}

/** Souffle max : 3 + PV de base de l'espèce / 50, plafonné à 8 (specs 4.5). */
export function maxBreathFor(speciesId: string): number {
  const baseHp = getSpecies(speciesId).baseStats.hp;
  return Math.min(B.breathMax, Math.floor(B.breathBase + baseHp / B.breathPerBaseHp));
}

function createFighter(input: BattleCreatureInput): FighterState {
  const species = getSpecies(input.speciesId);
  for (const move of input.moves) {
    if (!findMove(move)) throw new Error(`Capacité inconnue : ${move}`);
  }
  const moves = input.moves.includes(BASE_MOVE_ID)
    ? [...input.moves]
    : [BASE_MOVE_ID, ...input.moves];
  const maxBreath = maxBreathFor(input.speciesId);
  const maxHp = Math.max(1, input.stats.hp);
  return {
    id: input.id,
    speciesId: input.speciesId,
    type: species.type,
    level: input.level,
    stats: { ...input.stats },
    maxHp,
    hp: maxHp,
    maxBreath,
    breath: maxBreath,
    moves,
    status: null,
    stages: { atk: 0, def: 0, spd: 0 },
    dodgeBonus: null,
  };
}

/**
 * Démarre un combat (specs 4.8). La graine fixe tout l'aléa : mêmes équipes,
 * même graine et mêmes actions redonnent exactement le même combat.
 */
export function startBattle(
  teams: Record<Side, BattleTeamInput>,
  seed: number,
  rulesVersion: number,
  options: BattleOptions = {},
): BattleState {
  // Un combat stocké se rejoue avec les règles de son époque : toutes les versions
  // jusqu'à la courante sont acceptées, et les règles ajoutées depuis sont conditionnées
  // à `rulesVersion` (les passifs de rôle, par exemple).
  if (!Number.isInteger(rulesVersion) || rulesVersion < 1 || rulesVersion > RULES_VERSION) {
    throw new Error(`Règles v${rulesVersion} indisponibles (version courante : v${RULES_VERSION})`);
  }
  const side = (team: BattleTeamInput): SideState => {
    if (team.creatures.length === 0 || team.creatures.length > RULES.team.max) {
      throw new Error(`Une équipe compte de 1 à ${RULES.team.max} créatures`);
    }
    return {
      fighters: team.creatures.map(createFighter),
      active: 0,
      activeSince: 0,
      posture: team.posture ?? null,
    };
  };
  return {
    rulesVersion,
    seed: seed >>> 0,
    rngState: seed >>> 0,
    turn: 0,
    clearSky: options.clearSky === true,
    sides: { a: side(teams.a), b: side(teams.b) },
    expecting: { a: 'action', b: 'action' },
    outcome: null,
    capture: options.capture ? { ...options.capture, captured: null } : null,
  };
}

export function activeFighter(state: BattleState, side: Side): FighterState {
  const sideState = state.sides[side];
  const fighter = sideState.fighters[sideState.active];
  if (!fighter) throw new Error(`Aucune créature en jeu pour le camp ${side}`);
  return fighter;
}

function fighterAt(state: BattleState, side: Side, index: number): FighterState {
  const fighter = state.sides[side].fighters[index];
  if (!fighter) throw new Error(`Créature ${index} absente du camp ${side}`);
  return fighter;
}

function isSwitchTarget(state: BattleState, side: Side, index: number): boolean {
  const fighter = state.sides[side].fighters[index];
  return fighter !== undefined && fighter.hp > 0 && index !== state.sides[side].active;
}

/** Code d'erreur si l'action est refusée par les règles, `null` si elle est valable. */
export function validateAction(
  state: BattleState,
  side: Side,
  action: BattleAction | null,
): BattleErrorCode | null {
  if (state.outcome) return ErrorCode.Ended;
  const expected = state.expecting[side];
  if (expected === null) return action === null ? null : ErrorCode.ActionNotExpected;
  if (action === null) return ErrorCode.ActionRequired;
  if (action.kind === 'forfeit') return null;
  if (action.kind === 'capture') {
    if (state.capture?.by !== side) return ErrorCode.CaptureNotAllowed;
    return expected === 'replace' ? ErrorCode.ReplacementRequired : null;
  }
  if (action.kind === 'switch') {
    return isSwitchTarget(state, side, action.to) ? null : ErrorCode.InvalidSwitch;
  }
  if (expected === 'replace') return ErrorCode.ReplacementRequired;
  const fighter = activeFighter(state, side);
  if (!fighter.moves.includes(action.move)) return ErrorCode.UnknownMove;
  if (getMove(action.move).breathCost > fighter.breath) return ErrorCode.NotEnoughBreath;
  return null;
}

// --- Stats effectives -------------------------------------------------------

const POSTURE_MODIFIERS: Record<Posture, Partial<Record<StageStat, number>>> = {
  offensive: { atk: 1.2, def: 0.9 },
  defensive: { def: 1.2, spd: 0.9 },
  balanced: { spd: 1.15 },
};

/** Triangle des postures : chacune bat la suivante (specs 4.6). */
const POSTURE_BEATS: Record<Posture, Posture> = {
  offensive: 'balanced',
  defensive: 'offensive',
  balanced: 'defensive',
};

export function stageFactor(stage: number): number {
  return 1 + B.stageStep * stage;
}

export function effectiveStat(state: BattleState, side: Side, stat: StageStat): number {
  const fighter = activeFighter(state, side);
  const posture = state.sides[side].posture;
  let value = fighter.stats[stat] * stageFactor(fighter.stages[stat]);
  if (posture) value *= POSTURE_MODIFIERS[posture][stat] ?? 1;
  if (stat === 'spd' && fighter.status?.kind === 'winded') {
    value *= STATUS_EFFECTS.windedSpeedFactor;
  }
  return value;
}

export function moveType(move: MoveDefinition, user: FighterState): ElementType {
  return move.type ?? user.type;
}

/**
 * Dégâts avant aléa et critique (specs 4.3) :
 * puissance × ATQ / (ATQ + DEF cible) × type × posture, multipliés par la
 * croissance de niveau de l'attaquant (1 + 0,04 × (niveau − 1)) pour suivre
 * celle des PV : sans ce facteur, un combat de niveau 50 durerait trois fois
 * plus longtemps qu'au niveau 1.
 */
export function expectedDamage(state: BattleState, side: Side, move: MoveDefinition): number {
  if (move.power <= 0) return 0;
  const foe = otherSide(side);
  const user = activeFighter(state, side);
  const target = activeFighter(state, foe);
  const atk = effectiveStat(state, side, 'atk');
  const def = effectiveStat(state, foe, 'def') * (1 - move.ignoreDefense);
  const type = moveType(move, user);
  let damage = (move.power * atk) / (atk + def);
  damage *= 1 + RULES.statGrowthPerLevel * (user.level - 1);
  damage *= typeMultiplier(type, target.type);
  if (type === 'electric' && target.status?.kind === 'soaked') {
    damage *= STATUS_EFFECTS.soakedElectricFactor;
  }
  const posture = state.sides[side].posture;
  const foePosture = state.sides[foe].posture;
  if (posture && foePosture && POSTURE_BEATS[posture] === foePosture) {
    damage *= 1 + B.postureWinBonus;
  }
  if (move.lateBoost && state.turn + 1 >= move.lateBoost.fromTurn) damage *= move.lateBoost.factor;
  if (state.rulesVersion >= RULES.roles.sinceRulesVersion) {
    const situation = (who: Side, fighter: FighterState) => ({
      role: roleOf(fighter.speciesId),
      hpShare: fighter.maxHp > 0 ? fighter.hp / fighter.maxHp : 0,
      justEntered: state.sides[who].activeSince === state.turn,
    });
    damage *= roleDamageFactor(situation(side, user), situation(foe, target));
  }
  return damage;
}

/** Esquive : 5 % + max(0, VIT cible − VIT attaquant) / 10 points, plafonnée à 25 %, + bonus. */
export function dodgeChance(state: BattleState, attacker: Side): number {
  const foe = otherSide(attacker);
  const gap = Math.max(0, effectiveStat(state, foe, 'spd') - effectiveStat(state, attacker, 'spd'));
  const base = Math.min(B.dodgeMax, B.dodgeBase + gap / B.dodgeSpeedDivisor);
  return base + (activeFighter(state, foe).dodgeBonus?.bonus ?? 0);
}

// --- Résolution d'un tour ---------------------------------------------------

function cloneFighter(fighter: FighterState): FighterState {
  return {
    ...fighter,
    stats: { ...fighter.stats },
    moves: [...fighter.moves],
    status: fighter.status ? { ...fighter.status } : null,
    stages: { ...fighter.stages },
    dodgeBonus: fighter.dodgeBonus ? { ...fighter.dodgeBonus } : null,
  };
}

function cloneState(state: BattleState): BattleState {
  const side = (s: SideState): SideState => ({ ...s, fighters: s.fighters.map(cloneFighter) });
  return {
    ...state,
    sides: { a: side(state.sides.a), b: side(state.sides.b) },
    expecting: { ...state.expecting },
    outcome: state.outcome ? { ...state.outcome } : null,
    capture: state.capture ? { ...state.capture } : null,
  };
}

class TurnContext {
  readonly events: BattleEvent[] = [];
  constructor(
    readonly state: BattleState,
    readonly rng: Rng,
  ) {}

  emit(event: BattleEventPayload): void {
    this.events.push({ ...event, turn: this.state.turn + 1 });
  }
}

function switchIn(ctx: TurnContext, side: Side, to: number, replacement: boolean): void {
  const sideState = ctx.state.sides[side];
  const leaving = activeFighter(ctx.state, side);
  // Les crans sont remis à zéro quand la créature quitte le terrain (specs 4.5).
  leaving.stages = { atk: 0, def: 0, spd: 0 };
  leaving.dodgeBonus = null;
  const from = sideState.active;
  sideState.active = to;
  sideState.activeSince = ctx.state.turn;
  ctx.emit({ kind: 'switch', side, from, to, replacement });
}

function heal(ctx: TurnContext, side: Side, index: number, amount: number): void {
  const fighter = fighterAt(ctx.state, side, index);
  const healed = Math.min(fighter.maxHp - fighter.hp, Math.round(amount));
  if (healed <= 0 || fighter.hp <= 0) return;
  fighter.hp += healed;
  ctx.emit({ kind: 'heal', side, fighter: index, amount: healed, hpAfter: fighter.hp });
}

function changeStage(
  ctx: TurnContext,
  side: Side,
  index: number,
  stat: StageStat,
  delta: number,
): void {
  const fighter = fighterAt(ctx.state, side, index);
  if (fighter.hp <= 0) return;
  const before = fighter.stages[stat];
  const after = Math.max(-B.maxStage, Math.min(B.maxStage, before + delta));
  if (after === before) return;
  fighter.stages[stat] = after;
  ctx.emit({ kind: 'stage', side, fighter: index, stat, delta: after - before, stage: after });
}

function damage(
  ctx: TurnContext,
  side: Side,
  index: number,
  amount: number,
  details: { source: 'move' | 'burn'; crit: boolean; effectiveness: number },
): number {
  const fighter = fighterAt(ctx.state, side, index);
  const dealt = Math.min(fighter.hp, Math.max(1, Math.round(amount)));
  fighter.hp -= dealt;
  ctx.emit({
    kind: 'damage',
    side,
    fighter: index,
    amount: dealt,
    hpAfter: fighter.hp,
    ...details,
  });
  if (fighter.hp === 0) {
    fighter.status = null;
    ctx.emit({ kind: 'ko', side, fighter: index });
  }
  return dealt;
}

function useMove(ctx: TurnContext, side: Side, moveId: string): void {
  const { state, rng } = ctx;
  const sideState = state.sides[side];
  const userIndex = sideState.active;
  const user = activeFighter(state, side);
  if (user.hp <= 0) return;

  if (user.status?.kind === 'cramp' && rng.chance(STATUS_EFFECTS.crampSkipChance)) {
    ctx.emit({ kind: 'cramp', side, fighter: userIndex });
    return;
  }

  const move = getMove(moveId);
  user.breath -= move.breathCost;
  ctx.emit({ kind: 'move', side, fighter: userIndex, move: move.id });

  const foe = otherSide(side);
  const targetIndex = state.sides[foe].active;
  const target = activeFighter(state, foe);

  if (move.power > 0) {
    if (target.hp <= 0) return;
    if (rng.chance(dodgeChance(state, side))) {
      ctx.emit({ kind: 'dodge', side: foe, fighter: targetIndex });
      return;
    }
    const crit = rng.chance(move.critChance);
    const spread = 1 - B.damageSpread + rng.next() * 2 * B.damageSpread;
    const amount = expectedDamage(state, side, move) * (crit ? B.critMultiplier : 1) * spread;
    const effectiveness = typeMultiplier(moveType(move, user), target.type);
    const dealt = damage(ctx, foe, targetIndex, amount, { source: 'move', crit, effectiveness });

    for (const effect of move.effects) {
      switch (effect.kind) {
        case 'inflict':
          if (target.hp > 0 && target.status === null && rng.chance(effect.chance)) {
            target.status = { kind: effect.status, turnsLeft: STATUS_RULES[effect.status].turns };
            ctx.emit({ kind: 'status', side: foe, fighter: targetIndex, status: effect.status });
          }
          break;
        case 'stage':
          if (effect.chance !== undefined && !rng.chance(effect.chance)) break;
          if (effect.target === 'foe')
            changeStage(ctx, foe, targetIndex, effect.stat, effect.delta);
          else applySelfOrTeamStage(ctx, side, effect.target, effect.stat, effect.delta);
          break;
        case 'drain':
          heal(ctx, side, userIndex, dealt * effect.share);
          break;
        case 'relay': {
          const next = nextBenched(sideState);
          if (next !== null)
            heal(ctx, side, next, fighterAt(state, side, next).maxHp * effect.share);
          break;
        }
        case 'heal':
        case 'breath':
        case 'dodge':
          // Effets de soutien : sans objet sur une capacité offensive.
          break;
      }
    }
    return;
  }

  for (const effect of move.effects) {
    switch (effect.kind) {
      case 'heal': {
        const share =
          state.clearSky && effect.clearShare !== undefined ? effect.clearShare : effect.share;
        heal(ctx, side, userIndex, user.maxHp * share);
        break;
      }
      case 'stage':
        if (effect.target === 'foe') changeStage(ctx, foe, targetIndex, effect.stat, effect.delta);
        else applySelfOrTeamStage(ctx, side, effect.target, effect.stat, effect.delta);
        break;
      case 'breath': {
        const gained = Math.min(user.maxBreath - user.breath, effect.amount);
        user.breath += gained;
        ctx.emit({
          kind: 'breath',
          side,
          fighter: userIndex,
          amount: gained,
          breathAfter: user.breath,
        });
        break;
      }
      case 'dodge':
        user.dodgeBonus = { bonus: effect.bonus, turnsLeft: effect.turns };
        ctx.emit({ kind: 'dodge-up', side, fighter: userIndex, turns: effect.turns });
        break;
      case 'inflict':
      case 'drain':
      case 'relay':
        // Effets liés aux dégâts : sans objet sur une capacité de soutien.
        break;
    }
  }
}

function applySelfOrTeamStage(
  ctx: TurnContext,
  side: Side,
  target: 'self' | 'team',
  stat: StageStat,
  delta: number,
): void {
  const sideState = ctx.state.sides[side];
  if (target === 'self') {
    changeStage(ctx, side, sideState.active, stat, delta);
    return;
  }
  sideState.fighters.forEach((_, index) => changeStage(ctx, side, index, stat, delta));
}

/** Créature suivante encore debout sur le banc (ordre de l'équipe, en boucle). */
function nextBenched(sideState: SideState): number | null {
  const count = sideState.fighters.length;
  for (let step = 1; step < count; step += 1) {
    const index = (sideState.active + step) % count;
    if ((sideState.fighters[index]?.hp ?? 0) > 0) return index;
  }
  return null;
}

function teamHpShare(sideState: SideState): number {
  const hp = sideState.fighters.reduce((sum, f) => sum + f.hp, 0);
  const max = sideState.fighters.reduce((sum, f) => sum + f.maxHp, 0);
  return max === 0 ? 0 : hp / max;
}

function isDefeated(sideState: SideState): boolean {
  return sideState.fighters.every((fighter) => fighter.hp <= 0);
}

/**
 * Chance de capture actuelle (specs 4.5) : chance de base × (1 + part de PV
 * perdus par l'équipe adverse), soit ×2 sur une créature K.O. ; 0 hors rencontre.
 */
export function captureChance(state: BattleState): number {
  if (!state.capture) return 0;
  const missing = 1 - teamHpShare(state.sides[otherSide(state.capture.by)]);
  return Math.min(1, state.capture.baseChance * (1 + missing));
}

function rollCapture(ctx: TurnContext): boolean {
  const capture = ctx.state.capture;
  if (!capture) return false;
  const chance = captureChance(ctx.state);
  const success = ctx.rng.chance(chance);
  ctx.emit({ kind: 'capture', side: capture.by, chance, success });
  if (success) capture.captured = true;
  return success;
}

function finish(ctx: TurnContext, outcome: BattleOutcome): void {
  const capture = ctx.state.capture;
  // Rencontre gagnée sans capture : dernier essai, la créature vaincue ou épuisée
  // (×2 si K.O.) ; perdue ou abandonnée : la créature s'enfuit.
  if (capture && capture.captured === null) {
    if (outcome.winner !== capture.by || !rollCapture(ctx)) capture.captured = false;
  }
  ctx.state.outcome = outcome;
  ctx.state.expecting = { a: null, b: null };
  ctx.emit({ kind: 'end', winner: outcome.winner, reason: outcome.reason });
}

function endOfTurn(ctx: TurnContext): void {
  const { state } = ctx;
  for (const side of SIDES) {
    const index = state.sides[side].active;
    const fighter = activeFighter(state, side);
    if (fighter.hp <= 0) continue;
    if (fighter.status?.kind === 'burn') {
      damage(ctx, side, index, fighter.maxHp * STATUS_EFFECTS.burnShare, {
        source: 'burn',
        crit: false,
        effectiveness: 1,
      });
    }
    if (fighter.hp <= 0) continue;
    if (fighter.status?.kind !== 'winded') {
      fighter.breath = Math.min(fighter.maxBreath, fighter.breath + B.breathRegen);
    }
    if (fighter.status) {
      fighter.status.turnsLeft -= 1;
      if (fighter.status.turnsLeft <= 0) {
        ctx.emit({ kind: 'status-end', side, fighter: index, status: fighter.status.kind });
        fighter.status = null;
      }
    }
    if (fighter.dodgeBonus) {
      fighter.dodgeBonus.turnsLeft -= 1;
      if (fighter.dodgeBonus.turnsLeft <= 0) fighter.dodgeBonus = null;
    }
  }
}

function settle(ctx: TurnContext, turnPlayed: boolean): void {
  const { state } = ctx;
  const defeatedA = isDefeated(state.sides.a);
  const defeatedB = isDefeated(state.sides.b);
  if (defeatedA || defeatedB) {
    finish(ctx, { winner: defeatedA && defeatedB ? null : defeatedA ? 'b' : 'a', reason: 'ko' });
    return;
  }
  if (turnPlayed) state.turn += 1;
  if (state.turn >= B.maxTurns) {
    const shareA = teamHpShare(state.sides.a);
    const shareB = teamHpShare(state.sides.b);
    finish(ctx, {
      winner: shareA === shareB ? null : shareA > shareB ? 'a' : 'b',
      reason: 'turn-limit',
    });
    return;
  }
  for (const side of SIDES) {
    state.expecting[side] = activeFighter(state, side).hp <= 0 ? 'replace' : null;
  }
  if (state.expecting.a === null && state.expecting.b === null) {
    state.expecting = { a: 'action', b: 'action' };
  }
}

/**
 * Joue un tour (specs 4.5) et renvoie le nouvel état avec le journal des
 * évènements ; l'état reçu n'est pas modifié. Ordre : abandons, changements
 * de créature, puis capacités par priorité puis VIT (égalité tranchée par la
 * graine), enfin les effets de fin de tour. Quand une créature est K.O., le
 * tour suivant n'attend que son remplacement, qui ne coûte pas de tour.
 */
export function applyTurn(
  state: BattleState,
  actionA: BattleAction | null,
  actionB: BattleAction | null,
): { state: BattleState; events: BattleEvent[] } {
  const actions: Record<Side, BattleAction | null> = { a: actionA, b: actionB };
  for (const side of SIDES) {
    const error = validateAction(state, side, actions[side]);
    if (error) throw new BattleRuleError(error, side);
  }

  const next = cloneState(state);
  const rng = createRng(next.rngState);
  const ctx = new TurnContext(next, rng);
  const replacing = next.expecting.a !== 'action' && next.expecting.b !== 'action';

  const forfeits = SIDES.filter((side) => actions[side]?.kind === 'forfeit');
  if (forfeits.length > 0) {
    for (const side of forfeits) ctx.emit({ kind: 'forfeit', side });
    finish(ctx, {
      winner: forfeits.length === 2 ? null : otherSide(forfeits[0] ?? 'a'),
      reason: 'forfeit',
    });
    next.rngState = rng.state();
    return { state: next, events: ctx.events };
  }

  for (const side of SIDES) {
    if (actions[side]?.kind !== 'capture') continue;
    if (rollCapture(ctx)) {
      finish(ctx, { winner: side, reason: 'capture' });
      next.rngState = rng.state();
      return { state: next, events: ctx.events };
    }
  }

  for (const side of SIDES) {
    const action = actions[side];
    if (action?.kind === 'switch') switchIn(ctx, side, action.to, replacing);
  }

  if (!replacing) {
    const movers = SIDES.flatMap((side) => {
      const action = actions[side];
      return action?.kind === 'move' ? [{ side, move: getMove(action.move) }] : [];
    });
    const [first, second] = movers;
    if (first && second) {
      const speedA = effectiveStat(next, first.side, 'spd');
      const speedB = effectiveStat(next, second.side, 'spd');
      const swap =
        second.move.priority > first.move.priority ||
        (second.move.priority === first.move.priority &&
          (speedB > speedA || (speedB === speedA && rng.chance(0.5))));
      if (swap) movers.reverse();
    }
    for (const mover of movers) useMove(ctx, mover.side, mover.move.id);
    endOfTurn(ctx);
  }

  settle(ctx, !replacing);
  next.rngState = rng.state();
  return { state: next, events: ctx.events };
}

/** Part des PV restants d'une équipe (critère des 15 tours, et bonus de capture). */
export function hpShare(state: BattleState, side: Side): number {
  return teamHpShare(state.sides[side]);
}
