import type { Battle, BattleEventDto, BattleSide } from '@runmon/contracts';
import { findMove, type StatusKind } from '@runmon/game-core';
import { describeEvent } from './battle-text';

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

/** Effet visuel joué sur le panneau d'une créature. */
export type EffectKind = 'act' | 'hit' | 'crit' | 'dodge' | 'heal' | 'ko' | 'capture';

export interface PlaybackFrame {
  /** Position de l'évènement dans le journal : clé stable de l'animation. */
  eventIndex: number;
  line: string;
  snapshot: BattleSnapshot;
  effect: { side: BattleSide; kind: EffectKind } | null;
  /** Texte bref affiché sur le panneau touché (« −12 », « Esquive ! »). */
  callout: { side: BattleSide; text: string } | null;
  durationMs: number;
}

const DURATION_MS = {
  short: 650,
  impact: 900,
} as const;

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
): Pick<PlaybackFrame, 'effect' | 'callout'> & { impact: boolean } {
  const none = { effect: null, callout: null, impact: false };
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
      return {
        effect: { side: event.side, kind: event.crit ? 'crit' : 'hit' },
        callout: { side: event.side, text: `−${event.amount}` },
        impact: true,
      };
    }
    case 'heal': {
      const fighter = fighterOf(event.side, event.fighter);
      if (fighter) fighter.hp = event.hpAfter;
      return {
        effect: { side: event.side, kind: 'heal' },
        callout: { side: event.side, text: `+${event.amount} PV` },
        impact: false,
      };
    }
    case 'breath': {
      const fighter = fighterOf(event.side, event.fighter);
      if (fighter) fighter.breath = event.breathAfter;
      return { ...none, callout: { side: event.side, text: `+${event.amount} Souffle` } };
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
        effect: { side: event.side, kind: 'dodge' },
        callout: { side: event.side, text: 'Esquive !' },
        impact: false,
      };
    case 'ko': {
      const fighter = fighterOf(event.side, event.fighter);
      if (fighter) fighter.hp = 0;
      return {
        effect: { side: event.side, kind: 'ko' },
        callout: { side: event.side, text: 'K.O.' },
        impact: true,
      };
    }
    case 'capture': {
      const target = otherSide(event.side);
      return {
        effect: { side: target, kind: 'capture' },
        callout: { side: target, text: event.success ? 'Capturé !' : 'Raté !' },
        impact: true,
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
    const { effect, callout, impact } = apply(snapshot, event);
    const line = describeEvent(battle, event);
    if (line === null) return;
    frames.push({
      eventIndex,
      line,
      snapshot: cloneSnapshot(snapshot),
      effect,
      callout,
      durationMs: impact ? DURATION_MS.impact : DURATION_MS.short,
    });
  });
  if (frames.length > LONG_PLAYBACK_FRAMES) {
    for (const frame of frames) frame.durationMs = Math.round(frame.durationMs / 2);
  }
  return frames;
}
