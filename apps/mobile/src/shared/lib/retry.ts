import { ApiError } from '@runmon/api-client';

/**
 * Politique de nouvel essai des requêtes : une erreur 4xx ne se corrige pas en
 * réessayant ; une panne réseau ou une 5xx peut être passagère.
 */
export function shouldRetry(failureCount: number, error: unknown): boolean {
  if (error instanceof ApiError && error.status >= 400 && error.status < 500) return false;
  return failureCount < 3;
}

/** Session refusée par le serveur : expirée, révoquée ou mot de passe changé ailleurs. */
export function isSessionRejected(error: unknown): boolean {
  return error instanceof ApiError && error.status === 401;
}
