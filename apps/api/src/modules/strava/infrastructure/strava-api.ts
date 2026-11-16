import type { StravaStreams } from '../domain/strava-rules.js';

export interface StravaTokens {
  accessToken: string;
  refreshToken: string;
  expiresAt: Date;
}

export interface StravaGrant extends StravaTokens {
  athleteId: bigint;
  athleteName: string | null;
}

export interface StravaActivitySummary {
  id: bigint;
  sportType: string;
  startDate: Date;
  manual: boolean;
  trainer: boolean;
}

/** Réponse en erreur de Strava ; `status` 0 : Strava injoignable. */
export class StravaApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }

  /** Jeton refusé ou révoqué : l'accès n'est plus accordé. */
  get revoked(): boolean {
    return this.status === 400 || this.status === 401;
  }

  get rateLimited(): boolean {
    return this.status === 429;
  }
}

/**
 * Accès à l'API Strava. Classe abstraite pour servir de jeton d'injection Nest ;
 * `STRAVA_TRANSPORT` choisit HTTP ou un faux Strava en mémoire (tests).
 */
export abstract class StravaApi {
  abstract exchangeCode(code: string): Promise<StravaGrant>;
  abstract refresh(refreshToken: string): Promise<StravaTokens>;
  abstract deauthorize(accessToken: string): Promise<void>;
  /** Activités commencées après `after`, les plus récentes d'abord. */
  abstract listActivities(
    accessToken: string,
    after: Date,
    perPage: number,
  ): Promise<StravaActivitySummary[]>;
  abstract getActivity(accessToken: string, id: bigint): Promise<StravaActivitySummary>;
  abstract getStreams(accessToken: string, id: bigint): Promise<StravaStreams>;
}
