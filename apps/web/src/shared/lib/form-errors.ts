import { ApiError } from '@runmon/api-client';
import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';

/**
 * Reporte une erreur d'API sur le formulaire : erreurs de validation sur les
 * champs concernés, sinon un message global (`root`).
 */
export function applyApiError<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  messages: Partial<Record<string, string>> = {},
): void {
  if (!(error instanceof ApiError)) {
    setError('root', { message: 'Une erreur inattendue est survenue.' });
    return;
  }

  const fieldErrors = Object.entries(error.fieldErrors());
  if (fieldErrors.length > 0) {
    for (const [field, message] of fieldErrors) setError(field as Path<T>, { message });
    return;
  }

  setError('root', { message: messages[error.code] ?? describeApiError(error) });
}

/** Message générique selon la catégorie d'erreur, jamais selon le texte du serveur. */
export function describeApiError(error: ApiError): string {
  if (error.isNetworkError) return 'Serveur injoignable. Vérifiez votre connexion.';
  if (error.status === 429) return 'Trop de tentatives. Réessayez dans une minute.';
  if (error.status >= 500) return 'Le service rencontre un problème. Réessayez plus tard.';
  return error.message;
}
