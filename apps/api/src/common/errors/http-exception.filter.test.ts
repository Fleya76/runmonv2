import { NotFoundException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { AppError } from './app-error.js';
import { toErrorResponse } from './http-exception.filter.js';

describe('toErrorResponse', () => {
  it('conserve le code, le statut et les détails d’une AppError', () => {
    const error = AppError.validation([{ path: 'name', message: 'Requis' }]);
    expect(toErrorResponse(error, 'req-1')).toEqual({
      status: 400,
      body: {
        error: {
          code: 'VALIDATION_FAILED',
          message: 'La requête est invalide.',
          details: [{ path: 'name', message: 'Requis' }],
          correlationId: 'req-1',
        },
      },
    });
  });

  it('associe un code stable aux exceptions HTTP de Nest', () => {
    const { status, body } = toErrorResponse(new NotFoundException(), 'req-2');
    expect(status).toBe(404);
    expect(body.error.code).toBe('NOT_FOUND');
  });

  it('masque le message et la pile des erreurs inattendues', () => {
    const { status, body } = toErrorResponse(new Error('mot de passe = hunter2'), 'req-3');
    expect(status).toBe(500);
    expect(body.error.code).toBe('INTERNAL_ERROR');
    expect(JSON.stringify(body)).not.toContain('hunter2');
  });
});
