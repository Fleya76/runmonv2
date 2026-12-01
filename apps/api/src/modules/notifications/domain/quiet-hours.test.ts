import { describe, expect, it } from 'vitest';
import { conflictDigest, isConflictKind, isQuietHour, NIGHT_HELD_KINDS } from './quiet-hours.js';

describe('isQuietHour', () => {
  it('se tait de 21 h à 8 h, heure de Paris, été comme hiver', () => {
    // Hiver (UTC+1) : 20 h UTC = 21 h à Paris.
    expect(isQuietHour(new Date('2026-12-01T19:59:00Z'))).toBe(false);
    expect(isQuietHour(new Date('2026-12-01T20:00:00Z'))).toBe(true);
    expect(isQuietHour(new Date('2026-12-02T06:59:00Z'))).toBe(true);
    expect(isQuietHour(new Date('2026-12-02T07:00:00Z'))).toBe(false);
    // Été (UTC+2) : 6 h UTC = 8 h à Paris.
    expect(isQuietHour(new Date('2026-07-01T05:59:00Z'))).toBe(true);
    expect(isQuietHour(new Date('2026-07-01T06:00:00Z'))).toBe(false);
  });
});

describe('conflictDigest', () => {
  it('compte les alertes par genre et ouvre les zones s’il y en a', () => {
    expect(
      conflictDigest(['duel-defense', 'territory-lost', 'duel-defense', 'garrison-hit']),
    ).toEqual({
      title: 'Pendant votre absence',
      body: '2 défenses en ligue, 1 zone attaquée, 1 zone perdue.',
      url: '/zones',
    });
    expect(conflictDigest(['duel-defense', 'duel-defense']).url).toBe('/league');
  });

  it('ne retient que les alertes de conflit', () => {
    expect(isConflictKind('territory-lost')).toBe(true);
    expect(isConflictKind('crew-raid-done')).toBe(false);
  });
});

describe('NIGHT_HELD_KINDS', () => {
  it('retient la nuit les conflits et les nouvelles d’équipe, pas un import lancé par le joueur', () => {
    expect(NIGHT_HELD_KINDS).toEqual(
      expect.arrayContaining(['territory-lost', 'crew-raid-done', 'friendly-challenge']),
    );
    expect(NIGHT_HELD_KINDS).not.toContain('strava-import');
  });
});
