import type { User } from '@runmon/contracts';
import type { UserRecord } from '../infrastructure/auth.repository.js';

/** Contrat public : jamais le hash du mot de passe ni les champs internes. */
export function toUserDto(user: UserRecord): User {
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    createdAt: user.createdAt.toISOString(),
  };
}
