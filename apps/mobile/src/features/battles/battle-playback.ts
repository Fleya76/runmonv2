import type { Battle, BattleEventDto, BattleSide } from '@runmon/contracts';
import { findMove, type StatusKind } from '@runmon/game-core';
import { pick } from '../../shared/i18n/messages';
import { describeEvent } from './battle-text';
import { battleMessages } from './i18n';

/** Ce que l'écran montre d'une créature à un instant du rejeu. */
export interface FighterFrame {
  speciesId: string;
  level: number;
  hp: number;
  maxHp: number;
  breath: number;
  maxBreath: number;
  status: StatusKind | null;
  stages: { atk: number; def: number; spd: number };
}

export type BattleSnapshot = Record<BattleSide, { active: number; fighters: FighterFrame[] }>;

/**
 * Effet visuel joué sur le sprite d'une créature. `heavy` : coup très efficace,
 * marqué d'un court gel avant la secousse, comme le coup critique.
 */
export type EffectKind = 'act' | 'hit' | 'heavy' | 'crit' | 'dodge' | 'heal' | 'ko' | 'capture';

/**
 * Ton du texte flottant : la couleur dit l'efficacité du coup (DA § 4.3).
 * `strong` très efficace, `weak` résisté, `damage` coup normal.
 */
export type CalloutTone = 'damage' | 'strong' | 'weak' | 'heal' | 'info' | 'ko';

export interface Callout {
  side: BattleSide;
  text: string;
  tone: CalloutTone;
  /** Mention au-dessus du chiffre (« Critique ! », « Efficace ! »). */
  label: string | null;
}

export interface PlaybackFrame {
  /** Position de l'évènement dans le journal : clé stable de l'animation. */
  eventIndex: number;
  line: string;
  snapshot: BattleSnapshot;
  effect: { side: BattleSide; kind: EffectKind } | null;
  /** Texte bref affiché sur le sprite touché (« −12 », « Esquive ! »). */
  callout: Callout | null;
  durationMs: number;
}

const DURATION_MS = {
  short: 650,
  impact: 900,
  /** Critique ou coup très efficace : le temps de lire la mention. */
  heavy: 1050,
} as const;

type Pace = keyof typeof DURATION_MS;

/** Au-delà, le rejeu (bouton « Auto ») accélère pour ne pas durer une minute. */
const LONG_PLAYBACK_FRAMES = 12;

export function snapshotOf(battle: Battle): BattleSnapshot {
  const side = (key: BattleSide) => ({
    active: battle.sides[key].active,
    fighters: battle.sides[key].fighters.map((fighter) => ({
      speciesId: fighter.speciesId,
      level: fighter.level,
      hp: fighter.hp,
      maxHp: fighter.maxHp,
      breath: fighter.breath,
      maxBreath: fighter.maxBreath,
      status: fighter.status?.kind ?? null,
      stages: { ...fighter.stages },
    })),
  });
  return { a: side('a'), b: side('b') };
}

function cloneSnapshot(snapshot: BattleSnapshot): BattleSnapshot {
  const side = (key: BattleSide) => ({
    active: snapshot[key].active,
    fighters: snapshot[key].fighters.map((fighter) => ({
      ...fighter,
      stages: { ...fighter.stages },
    })),
  });
  return { a: side('a'), b: side('b') };
}

function otherSide(side: BattleSide): BattleSide {
  return side === 'a' ? 'b' : 'a';
}

/**
 * Applique un évènement à l'image courante. Le journal donne les PV après
 * chaque coup ; le Souffle dépensé se déduit de la capacité. La récupération
 * de fin de tour n'est pas dans le journal : l'image finale reprend l'état
 * exact renvoyé par le serveur.
 */
function apply(
  snapshot: BattleSnapshot,
  event: BattleEventDto,
): Pick<PlaybackFrame, 'effect' | 'callout'> & { pace: Pace } {
  const none = { effect: null, callout: null, pace: 'short' as const };
  const callout = (
    side: BattleSide,
    text: string,
    tone: CalloutTone,
    label: string | null = null,
  ) => ({ side, text, tone, label }) satisfies Callout;
  if (event.kind === 'end') return none;
  const fighterOf = (side: BattleSide, index: number) => snapshot[side].fighters[index];

  switch (event.kind) {
    case 'switch':
      snapshot[event.side].active = event.to;
      return { ...none, effect: { side: event.side, kind: 'act' } };
    case 'move': {
      const fighter = fighterOf(event.side, event.fighter);
      if (fighter) {
        fighter.breath = Math.max(0, fighter.breath - (findMove(event.move)?.breathCost ?? 0));
      }
      return { ...none, effect: { side: event.side, kind: 'act' } };
    }
    case 'damage': {
      const fighter = fighterOf(event.side, event.fighter);
      if (fighter) fighter.hp = event.hpAfter;
      const strong = event.source === 'move' && event.effectiveness > 1;
      const weak = event.source === 'move' && event.effectiveness < 1;
      const t = pick(battleMessages).callouts;
      const label = event.crit ? t.crit : strong ? t.strong : weak ? t.weak : null;
      return {
        effect: { side: event.side, kind: event.crit ? 'crit' : strong ? 'heavy' : 'hit' },
        callout: callout(
          event.side,
          `−${event.amount}`,
          strong ? 'strong' : weak ? 'weak' : 'damage',
          label,
        ),
        pace: event.crit || strong ? 'heavy' : 'impact',
      };
    }
    case 'heal': {
      const fighter = fighterOf(event.side, event.fighter);
      if (fighter) fighter.hp = event.hpAfter;
      return {
        ...none,
        effect: { side: event.side, kind: 'heal' },
        callout: callout(event.side, `+${event.amount} PV`, 'heal'),
      };
    }
    case 'breath': {
      const fighter = fighterOf(event.side, event.fighter);
      if (fighter) fighter.breath = event.breathAfter;
      return { ...none, callout: callout(event.side, `+${event.amount} Souffle`, 'info') };
    }
    case 'stage': {
      const fighter = fighterOf(event.side, event.fighter);
      if (fighter) fighter.stages[event.stat] = event.stage;
      return none;
    }
    case 'status': {
      const fighter = fighterOf(event.side, event.fighter);
      if (fighter) fighter.status = event.status;
      return none;
    }
    case 'status-end': {
      const fighter = fighterOf(event.side, event.fighter);
      if (fighter) fighter.status = null;
      return none;
    }
    case 'dodge':
      return {
        ...none,
        effect: { side: event.side, kind: 'dodge' },
        callout: callout(event.side, 'Esquive !', 'info'),
      };
    case 'ko': {
      const fighter = fighterOf(event.side, event.fighter);
      if (fighter) fighter.hp = 0;
      return {
        effect: { side: event.side, kind: 'ko' },
        callout: callout(event.side, 'K.O.', 'ko'),
        pace: 'impact',
      };
    }
    case 'capture': {
      const target = otherSide(event.side);
      return {
        effect: { side: target, kind: 'capture' },
        callout: event.success
          ? callout(target, pick(battleMessages).callouts.captured, 'heal')
          : callout(target, pick(battleMessages).callouts.missed, 'damage'),
        pace: 'impact',
      };
    }
    case 'cramp':
    case 'dodge-up':
    case 'forfeit':
      return none;
  }
}

/**
 * Découpe les nouveaux évènements du journal (à partir de `fromEvent`) en
 * images à montrer l'une après l'autre, en partant de ce que l'écran affichait.
 */
export function buildFrames(
  before: BattleSnapshot,
  battle: Battle,
  fromEvent: number,
): PlaybackFrame[] {
  const snapshot = cloneSnapshot(before);
  const frames: PlaybackFrame[] = [];
  battle.events.forEach((event, eventIndex) => {
    if (eventIndex < fromEvent) return;
    const { effect, callout, pace } = apply(snapshot, event);
    const line = describeEvent(battle, event);
    if (line === null) return;
    frames.push({
      eventIndex,
      line,
      snapshot: cloneSnapshot(snapshot),
      effect,
      callout,
      durationMs: DURATION_MS[pace],
    });
  });
  if (frames.length > LONG_PLAYBACK_FRAMES) {
    for (const frame of frames) frame.durationMs = Math.round(frame.durationMs / 2);
  }
  return frames;
}
