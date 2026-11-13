import type { ResponseConfig } from '@asteasolutions/zod-to-openapi';
import type { ZodType } from 'zod';
import { errorResponseSchema } from './errors.js';

const errorDescriptions = {
  400: 'Requête invalide (`VALIDATION_FAILED`, avec `details`).',
  401: 'Authentification requise ou session expirée.',
  403: "Authentifié, mais pas autorisé à effectuer l'action.",
  404: 'Ressource introuvable ou non visible pour cet utilisateur.',
  409: "Conflit avec l'état actuel de la ressource.",
  429: 'Trop de requêtes ; réessayer plus tard.',
} as const;

type DocumentedErrorStatus = keyof typeof errorDescriptions;

/** Réponses d'erreur au format standard, à fusionner dans `responses` d'une route. */
export function errorResponses(
  ...statuses: DocumentedErrorStatus[]
): Record<string, ResponseConfig> {
  const responses: Record<string, ResponseConfig> = {};
  for (const status of [...statuses, 500 as const]) {
    responses[String(status)] = {
      description: status === 500 ? 'Erreur interne inattendue.' : errorDescriptions[status],
      content: json(errorResponseSchema),
    };
  }
  return responses;
}

/** Corps JSON décrit par un schéma Zod. */
export function json(schema: ZodType): NonNullable<ResponseConfig['content']> {
  return { 'application/json': { schema } };
}

/** Route protégée : session par cookie (web) ou jeton Bearer (mobile). */
export const sessionSecurity: Record<string, string[]>[] = [{ sessionCookie: [] }, { bearer: [] }];
