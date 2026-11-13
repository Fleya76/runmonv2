import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { AppError } from '../errors/app-error.js';
import { ZodValidationPipe } from './zod-validation.pipe.js';

const pipe = new ZodValidationPipe(
  z.object({ name: z.string().min(1), tags: z.array(z.string()).max(2) }),
);

function captureError(fn: () => unknown): unknown {
  try {
    fn();
  } catch (error) {
    return error;
  }
  throw new Error('Aucune erreur levée');
}

describe('ZodValidationPipe', () => {
  it('retourne la valeur validée sans les champs inconnus', () => {
    expect(pipe.transform({ name: 'a', tags: [], role: 'admin' })).toEqual({ name: 'a', tags: [] });
  });

  it('lève une AppError VALIDATION_FAILED avec le chemin de chaque champ fautif', () => {
    const error = captureError(() => pipe.transform({ name: '', tags: ['a', 'b', 'c'] }));
    expect(error).toBeInstanceOf(AppError);
    const appError = error as AppError;
    expect(appError.status).toBe(400);
    expect(appError.code).toBe('VALIDATION_FAILED');
    expect(appError.details?.map((d) => d.path)).toEqual(['name', 'tags']);
  });

  it('refuse une entrée absente', () => {
    expect(() => pipe.transform(undefined)).toThrow(AppError);
  });
});
