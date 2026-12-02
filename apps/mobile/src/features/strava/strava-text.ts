import { ApiError } from '@runmon/api-client';
import { StravaErrorCode, type StravaStatus, stravaAuthOutcomeSchema } from '@runmon/contracts';
import { describeApiError } from '../../shared/lib/form-errors';
import { formatRelativeDays } from './strava-format';

/** Message après le retour de Strava (`?status=…`), ou `null` si l'issue est inconnue. */
export function outcomeMessage(
  status: unknown,
): { tone: 'success' | 'error'; text: string } | null {
  const parsed = stravaAuthOutcomeSchema.safeParse(status);
  if (!parsed.success) return null;
  switch (parsed.data) {
    case 'connected':
      return {
        tone: 'success',
        text: 'Compte Strava relié : vos sorties des 30 derniers jours arrivent.',
      };
    case 'denied':
      return { tone: 'error', text: 'Liaison annulée sur Strava.' };
    case 'already-linked':
      return { tone: 'error', text: 'Ce compte Strava est déjà relié à un autre joueur.' };
    case 'missing-scope':
      return {
        tone: 'error',
        text: 'Autorisez la lecture de vos activités sur Strava pour les importer.',
      };
    case 'expired':
      return { tone: 'error', text: 'La demande a expiré : recommencez.' };
    case 'error':
      return { tone: 'error', text: 'Strava n’a pas répondu. Réessayez dans un instant.' };
  }
}

/** Ce que fait la liaison en ce moment, en une phrase. */
export function statusLine(status: StravaStatus, now: Date): string {
  if (!status.connected) {
    return 'Reliez Strava : vos courses et marches y arrivent toutes seules, montre comprise.';
  }
  const who = status.athleteName ? `Relié à ${status.athleteName}` : 'Compte relié';
  if (status.pendingImports > 0) {
    const count = status.pendingImports > 1 ? `${status.pendingImports} sorties` : '1 sortie';
    return `${who} · ${count} en cours d’import…`;
  }
  const last = status.lastSyncAt
    ? ` · dernière synchronisation ${formatRelativeDays(new Date(status.lastSyncAt), now)}`
    : '';
  return `${who}${last}`;
}

/** Erreur d'une action Strava : Strava indisponible a son propre message. */
export function stravaErrorMessage(error: unknown): string {
  if (error instanceof ApiError && error.code === StravaErrorCode.Unavailable) {
    return 'Strava ne répond pas pour le moment. Réessayez plus tard.';
  }
  return describeApiError(error);
}

/** Résultat d'une synchronisation demandée par le joueur. */
export function syncResultText(queued: number): string {
  if (queued === 0) return 'Rien de nouveau sur Strava.';
  return queued === 1 ? '1 nouvelle sortie en route.' : `${queued} nouvelles sorties en route.`;
}
