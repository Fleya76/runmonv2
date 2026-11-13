import { describe, expect, it } from 'vitest';
import { addDays, addMinutes, generateSecretToken, hashSecretToken } from './secret-token.js';

describe('jetons secrets', () => {
  it('génère des jetons uniques et sûrs pour une URL', () => {
    const tokens = new Set(Array.from({ length: 100 }, generateSecretToken));
    expect(tokens.size).toBe(100);
    for (const token of tokens) expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });

  it('produit une empreinte stable qui ne contient pas le jeton', () => {
    const token = generateSecretToken();
    expect(hashSecretToken(token)).toBe(hashSecretToken(token));
    expect(hashSecretToken(token)).not.toContain(token);
    expect(hashSecretToken(token)).toMatch(/^[0-9a-f]{64}$/);
  });

  it('calcule les échéances', () => {
    const start = new Date('2026-01-31T10:00:00.000Z');
    expect(addDays(start, 30).toISOString()).toBe('2026-03-02T10:00:00.000Z');
    expect(addMinutes(start, 60).toISOString()).toBe('2026-01-31T11:00:00.000Z');
  });
});
