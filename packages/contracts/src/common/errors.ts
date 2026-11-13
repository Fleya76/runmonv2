import { z } from 'zod';

/**
 * Codes d'erreur applicatifs stables. Les clients basent leur comportement sur
 * ces codes, jamais sur le texte du message.
 *
 * Ajouter un code est compatible ; en renommer ou en supprimer un ne l'est pas
 * (des applications mobiles déjà installées peuvent s'en servir).
 */
export const ErrorCode = {
  ValidationFailed: 'VALIDATION_FAILED',
  Unauthenticated: 'UNAUTHENTICATED',
  Forbidden: 'FORBIDDEN',
  NotFound: 'NOT_FOUND',
  Conflict: 'CONFLICT',
  RateLimited: 'RATE_LIMITED',
  ServiceUnavailable: 'SERVICE_UNAVAILABLE',
  /** Version de l'application mobile plus supportée : mise à jour obligatoire. */
  ClientUpgradeRequired: 'CLIENT_UPGRADE_REQUIRED',
  InternalError: 'INTERNAL_ERROR',
} as const;

export type ErrorCode = (typeof ErrorCode)[keyof typeof ErrorCode];

export const validationIssueSchema = z
  .object({
    /** Chemin du champ en notation pointée, par exemple `members.0.email`. */
    path: z.string(),
    message: z.string(),
  })
  .meta({ id: 'ValidationIssue' });

export const errorResponseSchema = z
  .object({
    error: z.object({
      // `string` et non l'union des codes connus : un client ancien doit pouvoir
      // recevoir un code ajouté après sa publication sans échouer à la validation.
      code: z.string(),
      message: z.string(),
      details: z.array(validationIssueSchema).optional(),
      correlationId: z.string(),
    }),
  })
  .meta({ id: 'ErrorResponse' });

export type ValidationIssue = z.infer<typeof validationIssueSchema>;
export type ErrorResponse = z.infer<typeof errorResponseSchema>;

/** En-têtes envoyés par les applications natives pour la détection des versions obsolètes. */
export const CLIENT_PLATFORM_HEADER = 'x-client-platform';
export const CLIENT_VERSION_HEADER = 'x-client-version';
