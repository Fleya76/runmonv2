import {
  BASE_MOVE_ID,
  BattleRuleError,
  RULES_VERSION,
  WILD_AI_PROFILE,
  wildCreature,
  wildResult,
} from '@runmon/game-core';
import { describe, expect, it } from 'vitest';
import {
  battleResult,
  type BattleSetup,
  isExpired,
  nextDeadline,
  playCommand,
  replay,
  rewardKeyPrefix,
} from './battle-session.js';

function setup(turns: BattleSetup['turns'] = []): BattleSetup {
  const player = { ...wildCreature('flamorce', 8), id: '0190f6c2-0000-7000-8000-000000000001' };
  return {
    mode: 'wild',
    opponentProfile: WILD_AI_PROFILE,
    seed: 42,
    rulesVersion: RULES_VERSION,
    clearSky: false,
    teams: { a: { creatures: [player] }, b: { creatures: [wildCreature('gouttard', 8)] } },
    turns,
  };
}

describe('session de combat', () => {
  it('rejoue un combat à l’identique à partir des actions stockées', () => {
    const base = setup();
    const first = playCommand(base, replay(base).state, { kind: 'move', move: BASE_MOVE_ID });
    const second = playCommand(base, first.state, { kind: 'move', move: BASE_MOVE_ID });
    const stored = setup([...first.turns, ...second.turns]);
    const replayed = replay(stored);
    expect(replayed.state).toEqual(second.state);
    expect(replayed.events).toEqual([...first.events, ...second.events]);
  });

  it('fait jouer la créature sauvage à chaque tour', () => {
    const base = setup();
    const played = playCommand(base, replay(base).state, { kind: 'move', move: BASE_MOVE_ID });
    expect(played.turns).toHaveLength(1);
    expect(played.turns[0]?.b).not.toBeNull();
  });

  it('traduit la fuite en abandon : la créature s’en va', () => {
    const base = setup();
    const played = playCommand(base, replay(base).state, { kind: 'flee' });
    expect(wildResult(played.state)).toBe('fled');
  });

  it('termine le combat en combat rapide avec « Auto »', () => {
    const base = setup();
    const played = playCommand(base, replay(base).state, { kind: 'auto' });
    expect(played.state.outcome).not.toBeNull();
    expect(wildResult(played.state)).not.toBeNull();
    expect(played.turns.length).toBeGreaterThan(0);
  });

  it('refuse une capacité que la créature ne connaît pas', () => {
    const base = setup();
    expect(() => playCommand(base, replay(base).state, { kind: 'move', move: 'foudre' })).toThrow(
      BattleRuleError,
    );
  });

  it('donne l’issue d’un siège du point de vue de l’attaquant', () => {
    const siege: BattleSetup = { ...setup(), mode: 'siege', opponentProfile: 'counter' };
    expect(replay(siege).state.capture).toBeNull();
    const fled = playCommand(siege, replay(siege).state, { kind: 'flee' });
    expect(battleResult('siege', fled.state)).toBe('fled');
    const auto = playCommand(siege, replay(siege).state, { kind: 'auto' });
    expect(['won', 'lost']).toContain(battleResult('siege', auto.state));
    expect(battleResult('siege', replay(siege).state)).toBeNull();
  });

  it('expire 5 minutes après la dernière action', () => {
    const now = new Date('2026-11-13T18:00:00Z');
    const deadline = nextDeadline(now);
    expect(deadline.toISOString()).toBe('2026-11-13T18:05:00.000Z');
    expect(isExpired(deadline, now)).toBe(false);
    expect(isExpired(deadline, new Date('2026-11-13T18:05:00Z'))).toBe(true);
    expect(isExpired(null, now)).toBe(false);
  });
});

describe('rewardKeyPrefix', () => {
  it('retrouve les gains d’un duel ou d’un assaut, pas ceux d’une rencontre', () => {
    expect(rewardKeyPrefix({ duelId: 'd1', assaultId: null })).toBe('duel:d1:');
    expect(rewardKeyPrefix({ duelId: null, assaultId: 'a1' })).toBe('assault:a1:');
    expect(rewardKeyPrefix({ duelId: null, assaultId: null })).toBeNull();
  });
});
