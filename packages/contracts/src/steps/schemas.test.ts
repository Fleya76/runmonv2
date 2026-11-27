import { describe, expect, it } from 'vitest';
import { stepsSyncRequestSchema } from './schemas.js';

const hour = (hourStart: string, count = 500) => ({ hourStart, count });

describe('stepsSyncRequestSchema', () => {
  it('accepte des heures pile, en UTC ou avec un décalage', () => {
    const parsed = stepsSyncRequestSchema.safeParse({
      hours: [hour('2026-11-18T09:00:00Z'), hour('2026-11-18T11:00:00+01:00', 0)],
    });
    expect(parsed.success).toBe(true);
  });

  it('refuse une heure qui ne commence pas pile', () => {
    expect(
      stepsSyncRequestSchema.safeParse({ hours: [hour('2026-11-18T09:30:00Z')] }).success,
    ).toBe(false);
    expect(
      stepsSyncRequestSchema.safeParse({ hours: [hour('2026-11-18T09:00:00.500Z')] }).success,
    ).toBe(false);
  });

  it('refuse les comptes négatifs ou fractionnaires', () => {
    expect(
      stepsSyncRequestSchema.safeParse({ hours: [hour('2026-11-18T09:00:00Z', -1)] }).success,
    ).toBe(false);
    expect(
      stepsSyncRequestSchema.safeParse({ hours: [hour('2026-11-18T09:00:00Z', 1.5)] }).success,
    ).toBe(false);
  });

  it('borne le nombre d’heures envoyées', () => {
    expect(stepsSyncRequestSchema.safeParse({ hours: [] }).success).toBe(false);
    const many = Array.from({ length: 49 }, (_, i) =>
      hour(new Date(Date.UTC(2026, 10, 16) + i * 3600_000).toISOString()),
    );
    expect(stepsSyncRequestSchema.safeParse({ hours: many }).success).toBe(false);
    expect(stepsSyncRequestSchema.safeParse({ hours: many.slice(0, 48) }).success).toBe(true);
  });
});
