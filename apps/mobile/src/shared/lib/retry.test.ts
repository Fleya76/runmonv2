import { ApiError } from '@runmon/api-client';
import { describe, expect, it } from 'vitest';
import { isSessionRejected, shouldRetry } from './retry';

describe('shouldRetry', () => {
  it('ne réessaie pas une erreur client', () => {
    expect(shouldRetry(0, new ApiError(400, 'VALIDATION_FAILED', 'x'))).toBe(false);
    expect(shouldRetry(0, new ApiError(404, 'NOT_FOUND', 'x'))).toBe(false);
  });

  it('réessaie une panne réseau ou serveur, trois fois au plus', () => {
    const network = ApiError.network(new TypeError('Network request failed'));
    expect(shouldRetry(0, network)).toBe(true);
    expect(shouldRetry(2, new ApiError(503, 'SERVICE_UNAVAILABLE', 'x'))).toBe(true);
    expect(shouldRetry(3, network)).toBe(false);
  });
});

describe('isSessionRejected', () => {
  it('reconnaît uniquement une réponse 401', () => {
    expect(isSessionRejected(new ApiError(401, 'UNAUTHENTICATED', 'x'))).toBe(true);
    expect(isSessionRejected(new ApiError(403, 'FORBIDDEN', 'x'))).toBe(false);
    expect(isSessionRejected(new Error('x'))).toBe(false);
  });
});
