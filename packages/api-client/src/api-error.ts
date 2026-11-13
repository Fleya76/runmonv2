import { errorResponseSchema, type ValidationIssue } from '@runmon/contracts';

/** Codes produits côté client, quand la réponse ne vient pas de l'API. */
export const ClientErrorCode = {
  /** Pas de réseau, DNS, CORS, serveur injoignable… */
  NetworkUnavailable: 'NETWORK_UNAVAILABLE',
  /** Réponse d'erreur qui ne respecte pas le contrat (proxy, page HTML…). */
  UnexpectedResponse: 'UNEXPECTED_RESPONSE',
} as const;

/**
 * Erreur normalisée renvoyée par le client, quelle que soit la cause.
 * Les écrans décident quoi afficher à partir de `code`, jamais de `message`.
 */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details: ValidationIssue[] = [],
    readonly correlationId?: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }

  /** Erreurs de validation indexées par chemin de champ, pour les formulaires. */
  fieldErrors(): Record<string, string> {
    return Object.fromEntries(this.details.map((issue) => [issue.path, issue.message]));
  }

  get isNetworkError(): boolean {
    return this.code === ClientErrorCode.NetworkUnavailable;
  }

  static fromResponse(response: Response, body: unknown): ApiError {
    const parsed = errorResponseSchema.safeParse(body);
    if (!parsed.success) {
      return new ApiError(
        response.status,
        ClientErrorCode.UnexpectedResponse,
        `Réponse inattendue du serveur (HTTP ${response.status}).`,
        [],
        response.headers.get('x-request-id') ?? undefined,
      );
    }
    const { code, message, details, correlationId } = parsed.data.error;
    return new ApiError(response.status, code, message, details, correlationId);
  }

  static network(cause: unknown): ApiError {
    const error = new ApiError(0, ClientErrorCode.NetworkUnavailable, 'Serveur injoignable.');
    error.cause = cause;
    return error;
  }
}
