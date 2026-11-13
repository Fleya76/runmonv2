import { ApiError } from '@runmon/api-client';
import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';

/** Message générique selon la catégorie d'erreur, jamais selon le texte du serveur. */
export function describeApiError(error: unknown): string {
  if (!(error instanceof ApiError)) return 'Une erreur inattendue est survenue.';
  if (error.isNetworkError) return 'Pas de connexion au serveur. Vérifiez votre réseau.';
  if (error.status === 429) return 'Trop de tentatives. Réessayez dans une minute.';
  if (error.status >= 500) return 'Le service rencontre un problème. Réessayez plus tard.';
  return error.message;
}

/** Erreurs de validation sur les champs, sinon un message global (`root`). */
export function applyApiError<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  messages: Partial<Record<string, string>> = {},
): void {
  if (error instanceof ApiError) {
    const fieldErrors = Object.entries(error.fieldErrors());
    if (fieldErrors.length > 0) {
      for (const [field, message] of fieldErrors) setError(field as Path<T>, { message });
      return;
    }
    const custom = messages[error.code];
    if (custom) {
      setError('root', { message: custom });
      return;
    }
  }
  setError('root', { message: describeApiError(error) });
}
