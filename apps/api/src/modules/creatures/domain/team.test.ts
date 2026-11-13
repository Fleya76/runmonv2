import { describe, expect, it } from 'vitest';
import { decideActivate, decideAdd, decideMove } from './team.js';

describe('decideAdd', () => {
  it('accepte tant que l’équipe (5) et la réserve (30) ne sont pas pleines', () => {
    expect(decideAdd('team', { team: 4, reserve: 0 })).toEqual({ ok: true });
    expect(decideAdd('reserve', { team: 5, reserve: 29 })).toEqual({ ok: true });
  });

  it('refuse au-delà des limites', () => {
    expect(decideAdd('team', { team: 5, reserve: 0 })).toEqual({
      ok: false,
      violation: 'TEAM_FULL',
    });
    expect(decideAdd('reserve', { team: 0, reserve: 30 })).toEqual({
      ok: false,
      violation: 'RESERVE_FULL',
    });
  });
});

describe('decideMove', () => {
  const benched = { location: 'team' as const, isActive: false };

  it('envoie une créature de l’équipe en réserve', () => {
    expect(decideMove(benched, 'reserve', { team: 3, reserve: 0 })).toEqual({ ok: true });
  });

  it('garde la créature active dans l’équipe', () => {
    expect(decideMove({ ...benched, isActive: true }, 'reserve', { team: 3, reserve: 0 })).toEqual({
      ok: false,
      violation: 'ACTIVE_IN_RESERVE',
    });
  });

  it('refuse de rappeler dans une équipe pleine', () => {
    expect(
      decideMove({ location: 'reserve', isActive: false }, 'team', { team: 5, reserve: 1 }),
    ).toEqual({ ok: false, violation: 'TEAM_FULL' });
  });

  it('ne fait rien si la créature y est déjà, même pleine', () => {
    expect(decideMove(benched, 'team', { team: 5, reserve: 0 })).toEqual({ ok: true });
  });
});

describe('decideActivate', () => {
  it('n’active qu’une créature de l’équipe', () => {
    expect(decideActivate({ location: 'team' })).toEqual({ ok: true });
    expect(decideActivate({ location: 'reserve' })).toEqual({
      ok: false,
      violation: 'NOT_IN_TEAM',
    });
  });
});
