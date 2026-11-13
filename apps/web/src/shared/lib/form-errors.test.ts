import { ApiError } from '@runmon/api-client';
import { describe, expect, it, vi } from 'vitest';
import { applyApiError, describeApiError } from './form-errors';

describe('applyApiError', () => {
  it('place les erreurs de validation sur les champs', () => {
    const setError = vi.fn();
    const error = new ApiError(400, 'VALIDATION_FAILED', 'x', [
      { path: 'email', message: 'Invalide' },
    ]);
    applyApiError(error, setError);
    expect(setError).toHaveBeenCalledWith('email', { message: 'Invalide' });
  });

  it('traduit un code connu en message choisi par l’écran', () => {
    const setError = vi.fn();
    applyApiError(new ApiError(401, 'INVALID_CREDENTIALS', 'texte serveur'), setError, {
      INVALID_CREDENTIALS: 'E-mail ou mot de passe incorrect.',
    });
    expect(setError).toHaveBeenCalledWith('root', { message: 'E-mail ou mot de passe incorrect.' });
  });

  it('affiche un message générique pour une erreur non API', () => {
    const setError = vi.fn();
    applyApiError(new Error('boom'), setError);
    expect(setError).toHaveBeenCalledWith('root', {
      message: 'Une erreur inattendue est survenue.',
    });
  });
});

describe('describeApiError', () => {
  it('distingue panne réseau, limitation et erreur serveur', () => {
    expect(describeApiError(ApiError.network(new TypeError()))).toMatch(/injoignable/);
    expect(describeApiError(new ApiError(429, 'RATE_LIMITED', 'x'))).toMatch(/Trop de tentatives/);
    expect(describeApiError(new ApiError(503, 'X', 'détail interne'))).not.toContain('interne');
  });
});
