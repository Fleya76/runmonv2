import { ErrorCode, type ValidationIssue } from '@runmon/contracts';

/**
 * Erreur métier ou applicative attendue. Le filtre HTTP la traduit en réponse
 * au format standard ; les autres exceptions deviennent des erreurs 500.
 *
 * Indépendante de Nest : utilisable dans les couches application et domaine.
 */
export class AppError extends Error {
  constructor(
    readonly code: string,
    readonly status: number,
    message: string,
    readonly details?: ValidationIssue[],
  ) {
    super(message);
    this.name = 'AppError';
  }

  static validation(details: ValidationIssue[]): AppError {
    return new AppError(ErrorCode.ValidationFailed, 400, 'La requête est invalide.', details);
  }

  static notFound(code: string = ErrorCode.NotFound, message = 'Ressource introuvable.'): AppError {
    return new AppError(code, 404, message);
  }

  static forbidden(message = 'Action non autorisée.'): AppError {
    return new AppError(ErrorCode.Forbidden, 403, message);
  }

  static unauthenticated(message = 'Authentification requise.'): AppError {
    return new AppError(ErrorCode.Unauthenticated, 401, message);
  }

  static conflict(
    code: string = ErrorCode.Conflict,
    message = "Conflit avec l'état actuel.",
  ): AppError {
    return new AppError(code, 409, message);
  }
}
