import { describe, expect, it } from 'vitest';
import { CREW_INVITE_ALPHABET, crewInviteCodeSchema } from './schemas.js';

describe('crewInviteCodeSchema', () => {
  it('accepte un code tapé en minuscules, avec des espaces', () => {
    expect(crewInviteCodeSchema.parse(' kx7 m2p ')).toBe('KX7M2P');
  });

  it('refuse les caractères ambigus et les mauvaises longueurs', () => {
    // 0, O, 1, I, L, 5, S, 8 et B ne font pas partie de l'alphabet.
    for (const ambiguous of '0O1IL5S8B') expect(CREW_INVITE_ALPHABET).not.toContain(ambiguous);
    expect(crewInviteCodeSchema.safeParse('KX7M2S').success).toBe(false);
    expect(crewInviteCodeSchema.safeParse('KX7M2').success).toBe(false);
    expect(crewInviteCodeSchema.safeParse('KX7M2PQ').success).toBe(false);
  });
});
