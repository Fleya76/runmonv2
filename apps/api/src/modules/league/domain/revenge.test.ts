import { describe, expect, it } from 'vitest';
import { type RevengeFacts, revengeDeadline } from './revenge.js';

const resolvedAt = new Date('2026-11-16T10:00:00Z');
const lostDefense: RevengeFacts = {
  defenderId: 'eve',
  ranked: true,
  result: 'won',
  resolvedAt,
  revengeOfId: null,
  revengeTaken: false,
};
const hours = (h: number) => new Date(resolvedAt.getTime() + h * 3600 * 1000);

describe('revengeDeadline', () => {
  it('ouvre 24 h de revanche au défenseur battu d’un duel classé', () => {
    expect(revengeDeadline(lostDefense, 'eve', hours(1))).toEqual(hours(24));
    expect(revengeDeadline(lostDefense, 'eve', hours(24))).toBeNull();
  });

  it('la refuse à l’attaquant, et après une défense tenue ou un duel non classé', () => {
    expect(revengeDeadline(lostDefense, 'ada', hours(1))).toBeNull();
    expect(revengeDeadline({ ...lostDefense, result: 'lost' }, 'eve', hours(1))).toBeNull();
    expect(revengeDeadline({ ...lostDefense, result: null }, 'eve', hours(1))).toBeNull();
    expect(revengeDeadline({ ...lostDefense, ranked: false }, 'eve', hours(1))).toBeNull();
  });

  it('une seule fois, et jamais sur une revanche', () => {
    expect(revengeDeadline({ ...lostDefense, revengeTaken: true }, 'eve', hours(1))).toBeNull();
    expect(revengeDeadline({ ...lostDefense, revengeOfId: 'd0' }, 'eve', hours(1))).toBeNull();
  });
});
