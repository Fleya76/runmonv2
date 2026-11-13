import { describe, expect, it } from 'vitest';
import { errorResponseSchema } from './errors.js';

describe('errorResponseSchema', () => {
  it('accepte un code inconnu pour rester compatible avec les anciens clients', () => {
    const parsed = errorResponseSchema.safeParse({
      error: { code: 'CODE_AJOUTE_PLUS_TARD', message: 'x', correlationId: 'abc' },
    });
    expect(parsed.success).toBe(true);
  });

  it('exige un identifiant de corrélation', () => {
    const parsed = errorResponseSchema.safeParse({ error: { code: 'NOT_FOUND', message: 'x' } });
    expect(parsed.success).toBe(false);
  });
});
