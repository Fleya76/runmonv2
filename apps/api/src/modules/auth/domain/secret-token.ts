import { createHash, randomBytes } from 'node:crypto';

/**
 * Jetons secrets (session, réinitialisation) : 256 bits aléatoires, transmis
 * au client une seule fois. La base ne stocke que leur empreinte SHA-256 ; une
 * fuite de la base ne permet donc pas d'ouvrir de session.
 *
 * Un hachage rapide suffit ici, contrairement aux mots de passe : le jeton a
 * assez d'entropie pour rendre toute recherche exhaustive impossible.
 */
export function generateSecretToken(): string {
  return randomBytes(32).toString('base64url');
}

export function hashSecretToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * 24 * 60 * 60 * 1000);
}

export function addMinutes(date: Date, minutes: number): Date {
  return new Date(date.getTime() + minutes * 60 * 1000);
}
