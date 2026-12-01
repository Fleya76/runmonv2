import type { Duel } from '@runmon/contracts';
import { describe, expect, it } from 'vitest';
import { duelSummary, rankedLeftText, revengeText, toggleDefender } from './league-text';

const duel: Duel = {
  id: '0190f6c2-0000-7000-8000-000000000001',
  role: 'attacker',
  ranked: true,
  result: 'won',
  ratingDelta: 16,
  opponentName: 'Eve',
  opponentCreature: { speciesId: 'flamorce', level: 12 },
  opponentRating: 1_000,
  battleId: null,
  createdAt: '2026-11-14T10:00:00.000Z',
  isRevenge: false,
  revengeUntil: null,
};

describe('revengeText', () => {
  const now = new Date('2026-11-14T10:00:00.000Z');
  it('donne le temps restant, en heures puis en minutes', () => {
    expect(revengeText({ revengeUntil: '2026-11-15T07:30:00.000Z' }, now)).toContain('encore 21 h');
    expect(revengeText({ revengeUntil: '2026-11-14T10:20:00.000Z' }, now)).toContain(
      'encore 20 min',
    );
  });

  it('se tait sans revanche, ou une fois le délai passé', () => {
    expect(revengeText({ revengeUntil: null }, now)).toBeNull();
    expect(revengeText({ revengeUntil: '2026-11-14T09:00:00.000Z' }, now)).toBeNull();
  });
});

describe('duelSummary', () => {
  it('raconte l’issue en attaque, avec les points', () => {
    expect(duelSummary(duel)).toBe('Victoire contre Eve (+16 points).');
    expect(duelSummary({ ...duel, result: 'lost', ratingDelta: -16 })).toBe(
      'Défaite contre Eve (-16 points).',
    );
  });

  it('raconte l’issue en défense', () => {
    const defended: Duel = { ...duel, role: 'defender' };
    expect(duelSummary(defended)).toBe('Votre défense a tenu face à Eve (+16 points).');
    expect(duelSummary({ ...defended, result: 'lost', ratingDelta: -16 })).toBe(
      'Eve a battu votre défense (-16 points).',
    );
  });

  it('signale un duel hors classement ou en cours', () => {
    expect(duelSummary({ ...duel, ranked: false, ratingDelta: 0 })).toBe(
      'Victoire contre Eve (hors classement).',
    );
    expect(duelSummary({ ...duel, result: null, ratingDelta: 0 })).toBe(
      'Duel en cours contre Eve.',
    );
  });
});

describe('rankedLeftText', () => {
  it('accorde le nombre de duels restants', () => {
    expect(rankedLeftText({ rankedLeft: 3 })).toBe('3 duels classés restants aujourd’hui.');
    expect(rankedLeftText({ rankedLeft: 1 })).toBe('1 duel classé restant aujourd’hui.');
    expect(rankedLeftText({ rankedLeft: 0 })).toContain('ne comptent ni pour le classement');
  });
});

describe('toggleDefender', () => {
  it('ajoute, retire, et ne dépasse pas 3 créatures', () => {
    expect(toggleDefender([], 'a')).toEqual(['a']);
    expect(toggleDefender(['a', 'b'], 'a')).toEqual(['b']);
    expect(toggleDefender(['a', 'b', 'c'], 'd')).toEqual(['a', 'b', 'c']);
  });
});
