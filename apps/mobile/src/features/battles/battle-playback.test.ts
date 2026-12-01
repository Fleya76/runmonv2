import type { Battle, BattleFighterDto } from '@runmon/contracts';
import { describe, expect, it } from 'vitest';
import { buildFrames, snapshotOf } from './battle-playback';

function fighter(speciesId: string, hp: number, breath = 4): BattleFighterDto {
  return {
    creatureId: null,
    speciesId,
    level: 12,
    hp,
    maxHp: 60,
    breath,
    maxBreath: 4,
    status: null,
    stages: { atk: 0, def: 0, spd: 0 },
    moves: ['elan', 'braise'],
  };
}

function battleWith(a: BattleFighterDto, b: BattleFighterDto, events: Battle['events']): Battle {
  return {
    id: '0190f6c2-0000-7000-8000-000000000001',
    mode: 'wild',
    perspective: 'owner',
    dropId: null,
    siegeId: null,
    duelId: null,
    assaultId: null,
    status: 'active',
    step: 1,
    turn: 1,
    expecting: 'action',
    sides: { a: { active: 0, fighters: [a] }, b: { active: 0, fighters: [b] } },
    captureChance: 0.5,
    result: null,
    events,
    expiresAt: null,
    createdAt: '2026-11-13T18:00:00.000Z',
    finishedAt: null,
    rewards: null,
    arena: null,
  };
}

const before = battleWith(fighter('flamorce', 60), fighter('gouttard', 60), []);
const after = battleWith(fighter('flamorce', 48, 3), fighter('gouttard', 30, 4), [
  { kind: 'move', turn: 1, side: 'a', fighter: 0, move: 'braise' },
  {
    kind: 'damage',
    turn: 1,
    side: 'b',
    fighter: 0,
    amount: 30,
    hpAfter: 30,
    source: 'move',
    crit: true,
    effectiveness: 1,
  },
  { kind: 'status', turn: 1, side: 'b', fighter: 0, status: 'burn' },
  { kind: 'move', turn: 1, side: 'b', fighter: 0, move: 'elan' },
  { kind: 'dodge', turn: 1, side: 'a', fighter: 0 },
]);

describe('rejeu d’un tour', () => {
  const frames = buildFrames(snapshotOf(before), after, 0);

  it('montre une image par évènement raconté, dans l’ordre', () => {
    expect(frames.map((frame) => frame.line)).toEqual([
      'Flamorce utilise Braise.',
      'Coup critique ! Gouttard sauvage perd 30 PV.',
      'Gouttard sauvage est brûlé.',
      'Gouttard sauvage utilise Élan.',
      'Flamorce esquive !',
    ]);
  });

  it('fait évoluer PV, Souffle et statut au fil des évènements', () => {
    const [move, hit, burn] = frames;
    expect(move?.snapshot.a.fighters[0]?.breath).toBe(2);
    expect(move?.snapshot.b.fighters[0]?.hp).toBe(60);
    expect(hit?.snapshot.b.fighters[0]?.hp).toBe(30);
    expect(hit?.snapshot.b.fighters[0]?.status).toBeNull();
    expect(burn?.snapshot.b.fighters[0]?.status).toBe('burn');
  });

  it('associe à chaque image son effet et son texte flottant', () => {
    expect(frames[0]?.effect).toEqual({ side: 'a', kind: 'act' });
    expect(frames[1]).toMatchObject({
      effect: { side: 'b', kind: 'crit' },
      callout: { side: 'b', text: '−30', label: 'Critique !' },
    });
    expect(frames[4]).toMatchObject({
      effect: { side: 'a', kind: 'dodge' },
      callout: { side: 'a', text: 'Esquive !' },
    });
    // Un coup porté dure plus longtemps à l'écran qu'une simple annonce.
    expect(frames[1]?.durationMs).toBeGreaterThan(frames[0]?.durationMs ?? 0);
  });

  it('ne rejoue que les évènements nouveaux', () => {
    expect(buildFrames(snapshotOf(before), after, 3).map((frame) => frame.eventIndex)).toEqual([
      3, 4,
    ]);
  });

  it('accélère un long rejeu (bouton « Auto »)', () => {
    const many = battleWith(
      fighter('flamorce', 60),
      fighter('gouttard', 60),
      Array.from({ length: 20 }, () => ({
        kind: 'move' as const,
        turn: 1,
        side: 'a' as const,
        fighter: 0,
        move: 'elan',
      })),
    );
    const long = buildFrames(snapshotOf(before), many, 0);
    expect(long[0]?.durationMs).toBeLessThan(frames[0]?.durationMs ?? 0);
  });
});

describe('buildFrames, efficacité', () => {
  const hit = (effectiveness: number) =>
    buildFrames(
      snapshotOf(before),
      battleWith(fighter('flamorce', 60), fighter('gouttard', 40), [
        {
          kind: 'damage',
          turn: 1,
          side: 'b',
          fighter: 0,
          amount: 20,
          hpAfter: 40,
          source: 'move',
          crit: false,
          effectiveness,
        },
      ]),
      0,
    )[0];

  it('colore le chiffre selon l’efficacité et nomme le coup', () => {
    expect(hit(1.3)).toMatchObject({
      effect: { side: 'b', kind: 'heavy' },
      callout: { tone: 'strong', label: 'Efficace !' },
    });
    expect(hit(0.75)?.callout).toMatchObject({ tone: 'weak', label: 'Résisté' });
    expect(hit(1)?.callout).toMatchObject({ tone: 'damage', label: null });
  });

  it('laisse un coup très efficace plus longtemps à l’écran', () => {
    expect(hit(1.3)?.durationMs).toBeGreaterThan(hit(1)?.durationMs ?? 0);
  });
});
