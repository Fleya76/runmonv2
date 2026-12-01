import { describe, expect, it } from 'vitest';
import { remindersDue } from './reminders.js';

describe('remindersDue', () => {
  it('rappelle la série le samedi et le repos les autres jours, de 8 h à 18 h UTC', () => {
    // 28 novembre 2026 : un samedi.
    expect(remindersDue(new Date('2026-11-28T10:00:00Z'))).toEqual({ streak: true, rested: false });
    expect(remindersDue(new Date('2026-11-27T10:00:00Z'))).toEqual({ streak: false, rested: true });
  });

  it('ne rappelle rien la nuit', () => {
    expect(remindersDue(new Date('2026-11-28T07:59:00Z'))).toEqual({
      streak: false,
      rested: false,
    });
    expect(remindersDue(new Date('2026-11-27T18:00:00Z'))).toEqual({
      streak: false,
      rested: false,
    });
  });
});
