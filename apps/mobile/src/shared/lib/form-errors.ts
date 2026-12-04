import { ApiError } from '@runmon/api-client';
import { apiErrorMessage } from '../i18n/api-errors';
import { commonMessages } from '../i18n/common';
import { getLocale } from '../i18n/locale';
import { pick } from '../i18n/messages';
import type { FieldError, FieldValues, Path, UseFormSetError } from 'react-hook-form';

/**
 * Message d'une erreur d'API, jamais d'après le texte du serveur sauf en français :
 * le serveur écrit déjà en français, avec les chiffres utiles. Ailleurs, le code
 * de l'erreur choisit le message traduit.
 */
export function describeApiError(error: unknown): string {
  const t = pick(commonMessages).errors;
  if (!(error instanceof ApiError)) return t.unexpected;
  if (error.isNetworkError) return t.network;
  if (error.status === 429) return t.rateLimited;
  if (error.status >= 500) return t.server;
  const locale = getLocale();
  if (locale === 'fr') return error.message;
  return apiErrorMessage(error.code, locale) ?? t.refused;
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

/**
 * Message d'un champ invalide, choisi par le type de l'erreur de validation
 * (`too_small`, `invalid_format`…) : les schémas des contrats écrivent en français,
 * ou pas du tout (message anglais par défaut de Zod). Sans message prévu pour ce
 * type (erreur de champ renvoyée par le serveur), le texte reçu est gardé.
 */
export function fieldError(
  error: FieldError | undefined,
  messages: Partial<Record<string, string>>,
): string | undefined {
  if (!error) return undefined;
  return messages[error.type] ?? error.message;
}
