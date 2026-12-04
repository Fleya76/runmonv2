import { ApiError } from '@runmon/api-client';
import { StravaErrorCode, type StravaStatus, stravaAuthOutcomeSchema } from '@runmon/contracts';
import { describeApiError } from '../../shared/lib/form-errors';
import { pick } from '../../shared/i18n/messages';
import { stravaMessages } from './i18n';
import { formatRelativeDays } from './strava-format';

/** Message après le retour de Strava (`?status=…`), ou `null` si l'issue est inconnue. */
export function outcomeMessage(
  status: unknown,
): { tone: 'success' | 'error'; text: string } | null {
  const parsed = stravaAuthOutcomeSchema.safeParse(status);
  if (!parsed.success) return null;
  const t = pick(stravaMessages).outcome;
  switch (parsed.data) {
    case 'connected':
      return { tone: 'success', text: t.connected };
    case 'denied':
      return { tone: 'error', text: t.denied };
    case 'already-linked':
      return { tone: 'error', text: t.alreadyLinked };
    case 'missing-scope':
      return { tone: 'error', text: t.missingScope };
    case 'expired':
      return { tone: 'error', text: t.expired };
    case 'error':
      return { tone: 'error', text: t.error };
  }
}

/** Ce que fait la liaison en ce moment, en une phrase. */
export function statusLine(status: StravaStatus, now: Date): string {
  const t = pick(stravaMessages);
  if (!status.connected) return t.notConnected;
  const who = status.athleteName ? t.linkedTo(status.athleteName) : t.linked;
  if (status.pendingImports > 0) return t.importing(who, status.pendingImports);
  const last = status.lastSyncAt
    ? t.lastSync(formatRelativeDays(new Date(status.lastSyncAt), now))
    : '';
  return `${who}${last}`;
}

/** Erreur d'une action Strava : Strava indisponible a son propre message. */
export function stravaErrorMessage(error: unknown): string {
  if (error instanceof ApiError && error.code === StravaErrorCode.Unavailable) {
    return pick(stravaMessages).unavailable;
  }
  return describeApiError(error);
}

/** Résultat d'une synchronisation demandée par le joueur. */
export function syncResultText(queued: number): string {
  const t = pick(stravaMessages);
  return queued === 0 ? t.nothingNew : t.queued(queued);
}
