import { randomInt } from 'node:crypto';
import { CREW_INVITE_ALPHABET, CREW_INVITE_LENGTH } from '@runmon/contracts';

/**
 * Code d'invitation d'une équipe (ADR 0034), tiré au hasard dans un alphabet
 * sans caractères ambigus. `pick` est remplaçable pour les tests.
 */
export function generateInviteCode(
  pick: (max: number) => number = (max) => randomInt(max),
): string {
  let code = '';
  for (let index = 0; index < CREW_INVITE_LENGTH; index += 1) {
    code += CREW_INVITE_ALPHABET[pick(CREW_INVITE_ALPHABET.length)] ?? '';
  }
  return code;
}
