import { describe, expect, it } from 'vitest';
import { raidJustDefeated, raidWeek } from './raid-week.js';

describe('raidWeek', () => {
  it('commence le lundi à 0 h UTC et dure sept jours', () => {
    // Le dimanche 29 novembre 2026, 23 h : semaine commencée le lundi 23.
    const week = raidWeek(new Date('2026-11-29T23:00:00.000Z'));
    expect(week.start.toISOString()).toBe('2026-11-23T00:00:00.000Z');
    expect(week.end.toISOString()).toBe('2026-11-30T00:00:00.000Z');
    // Le lundi suivant change de semaine.
    expect(raidWeek(new Date('2026-11-30T00:00:00.000Z')).index).toBe(week.index + 1);
  });
});

describe('raidJustDefeated', () => {
  it('ne vaut qu’au passage de la barre des PV', () => {
    expect(raidJustDefeated({ before: 190, after: 200, hp: 200 })).toBe(true);
    expect(raidJustDefeated({ before: 190, after: 199, hp: 200 })).toBe(false);
    // Déjà vaincu avant cette contribution : pas de nouvelle notification.
    expect(raidJustDefeated({ before: 200, after: 210, hp: 200 })).toBe(false);
  });
});
