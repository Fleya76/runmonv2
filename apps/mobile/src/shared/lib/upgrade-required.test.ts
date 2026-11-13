import { ApiError } from '@runmon/api-client';
import { describe, expect, it } from 'vitest';
import { detectUpgradeRequired } from './upgrade-required';

describe('detectUpgradeRequired', () => {
  it('ignore les autres erreurs', () => {
    expect(detectUpgradeRequired(new ApiError(401, 'UNAUTHENTICATED', 'x'))).toBe(false);
    expect(detectUpgradeRequired(new Error('x'))).toBe(false);
  });

  it('reconnaît la demande de mise à jour par son code, pas par son message', () => {
    expect(
      detectUpgradeRequired(new ApiError(426, 'CLIENT_UPGRADE_REQUIRED', 'texte quelconque')),
    ).toBe(true);
  });
});
