import { CREW_INVITE_ALPHABET, crewInviteCodeSchema } from '@runmon/contracts';
import { describe, expect, it } from 'vitest';
import { generateInviteCode } from './invite-code.js';

describe('generateInviteCode', () => {
  it('tire 6 caractères de l’alphabet, accepté tel quel par le contrat', () => {
    for (let draw = 0; draw < 50; draw += 1) {
      const code = generateInviteCode();
      expect(crewInviteCodeSchema.parse(code)).toBe(code);
    }
  });

  it('suit le tirage fourni', () => {
    expect(generateInviteCode(() => 0)).toBe(CREW_INVITE_ALPHABET[0]?.repeat(6));
  });
});
