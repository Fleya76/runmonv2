import type { Battle } from '@runmon/contracts';
import { useCallback, useEffect, useState } from 'react';
import {
  type BattleSnapshot,
  buildFrames,
  type PlaybackFrame,
  snapshotOf,
} from './battle-playback';

interface Tracked {
  battle: Battle;
  frames: PlaybackFrame[];
  index: number;
}

export interface BattlePlayback {
  /** Un rejeu est en cours : les actions attendent qu'il se termine. */
  playing: boolean;
  /** Image affichée : celle du rejeu, ou l'état exact du combat une fois le rejeu fini. */
  snapshot: BattleSnapshot;
  frame: PlaybackFrame | null;
  /** Phrases à afficher : celles déjà jouées du rejeu, sinon le dernier tour. */
  lines: string[] | null;
  skip: () => void;
}

/**
 * Rejoue les nouveaux évènements du combat un par un après chaque action. À
 * l'ouverture de l'écran, rien n'est rejoué : le combat s'affiche tel quel.
 */
export function useBattlePlayback(battle: Battle): BattlePlayback {
  const [tracked, setTracked] = useState<Tracked>({ battle, frames: [], index: 0 });

  // Nouveau combat reçu : on prépare le rejeu de ses nouveaux évènements,
  // à partir de ce qui était affiché (mise à jour d'état pendant le rendu,
  // recommandée par React pour un état dérivé d'une prop).
  if (tracked.battle !== battle) {
    const previous = tracked.battle;
    const grew = previous.id === battle.id && battle.events.length > previous.events.length;
    setTracked({
      battle,
      frames: grew ? buildFrames(snapshotOf(previous), battle, previous.events.length) : [],
      index: 0,
    });
  }

  const frame = tracked.frames[tracked.index] ?? null;

  useEffect(() => {
    if (!frame) return;
    const timer = setTimeout(
      () => setTracked((current) => ({ ...current, index: current.index + 1 })),
      frame.durationMs,
    );
    return () => clearTimeout(timer);
  }, [frame]);

  const skip = useCallback(
    () => setTracked((current) => ({ ...current, index: current.frames.length })),
    [],
  );

  return {
    playing: frame !== null,
    snapshot: frame ? frame.snapshot : snapshotOf(battle),
    frame,
    lines: frame ? tracked.frames.slice(0, tracked.index + 1).map((item) => item.line) : null,
    skip,
  };
}
