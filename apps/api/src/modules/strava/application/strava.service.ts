import { createHash, randomBytes } from 'node:crypto';
import { Inject, Injectable, Logger } from '@nestjs/common';
import {
  type StravaAuthOutcome,
  type StravaCallbackQuery,
  StravaErrorCode,
  type StravaWebhookEvent,
} from '@runmon/contracts';
import { RULES } from '@runmon/game-core';
import { AppError } from '../../../common/errors/app-error.js';
import { ENV, type Env } from '../../../config/env.js';
import { CreaturesRepository, playerNotOnboarded } from '../../creatures/index.js';
import {
  grantsActivityRead,
  importableKind,
  isAllowedReturnUrl,
  returnWith,
  STRAVA_SCOPE,
} from '../domain/strava-rules.js';
import {
  StravaApi,
  type StravaActivitySummary,
  StravaApiError,
} from '../infrastructure/strava-api.js';
import {
  AthleteAlreadyLinkedError,
  type ConnectionRecord,
  StravaRepository,
} from '../infrastructure/strava.repository.js';
import { TokenCipher } from '../infrastructure/token-cipher.js';

const STATE_TTL_MS = 10 * 60 * 1000;
/** Un jeton qui expire dans moins de 5 minutes est rafraîchi avant usage. */
const REFRESH_MARGIN_MS = 5 * 60 * 1000;
/** Activités lues par synchronisation (une seule page). */
const SYNC_PAGE = 30;

const notConnected = () =>
  AppError.conflict(StravaErrorCode.NotConnected, 'Aucun compte Strava n’est relié.');

function hashState(state: string): string {
  return createHash('sha256').update(state).digest('hex');
}

export interface StravaStatusView {
  available: boolean;
  connection: ConnectionRecord | null;
  pendingImports: number;
}

/** L'accès au compte Strava n'est plus accordé : la liaison a été effacée. */
export class StravaRevokedError extends Error {}

/** Liaison d'un compte Strava et alimentation de la file d'import (ADR 0026). */
@Injectable()
export class StravaService {
  private readonly logger = new Logger('Strava');
  private readonly cipher: TokenCipher | null;

  constructor(
    private readonly strava: StravaRepository,
    private readonly api: StravaApi,
    private readonly creatures: CreaturesRepository,
    @Inject(ENV) private readonly env: Env,
  ) {
    this.cipher = env.STRAVA_TOKEN_KEY ? new TokenCipher(env.STRAVA_TOKEN_KEY) : null;
  }

  get available(): boolean {
    return Boolean(this.env.STRAVA_CLIENT_ID && this.cipher && this.env.API_PUBLIC_URL);
  }

  private requireAvailable(): TokenCipher {
    if (!this.available || !this.cipher) {
      throw new AppError(
        StravaErrorCode.Unavailable,
        503,
        'La liaison avec Strava n’est pas disponible sur ce serveur.',
      );
    }
    return this.cipher;
  }

  async status(playerId: string): Promise<StravaStatusView> {
    const [connection, pendingImports] = await Promise.all([
      this.strava.findConnection(playerId),
      this.strava.countPending(playerId),
    ]);
    return { available: this.available, connection, pendingImports };
  }

  // --- Autorisation ----------------------------------------------------------

  /** Adresse de la page d'autorisation de Strava, liée à une demande à usage unique. */
  async authorizeUrl(playerId: string, returnUrl: string, now = new Date()): Promise<string> {
    this.requireAvailable();
    if (!isAllowedReturnUrl(returnUrl, this.env.STRAVA_RETURN_URL_PREFIXES)) {
      throw new AppError(
        StravaErrorCode.InvalidReturnUrl,
        400,
        'Adresse de retour vers l’application refusée.',
      );
    }
    if (!(await this.creatures.playerExists(playerId))) throw playerNotOnboarded();
    await this.strava.purgeStates(now);
    const state = randomBytes(32).toString('base64url');
    await this.strava.saveState(
      hashState(state),
      playerId,
      returnUrl,
      new Date(now.getTime() + STATE_TTL_MS),
    );
    const url = new URL('https://www.strava.com/oauth/authorize');
    url.search = new URLSearchParams({
      client_id: this.env.STRAVA_CLIENT_ID ?? '',
      redirect_uri: this.callbackUrl(),
      response_type: 'code',
      approval_prompt: 'auto',
      scope: STRAVA_SCOPE,
      state,
    }).toString();
    return url.toString();
  }

  private callbackUrl(): string {
    return `${(this.env.API_PUBLIC_URL ?? '').replace(/\/$/, '')}/api/v1/strava/callback`;
  }

  /**
   * Retour du navigateur après la page de Strava. Renvoie l'adresse vers
   * laquelle rediriger, ou `null` si la demande est inconnue (rien de sûr où
   * rediriger).
   */
  async completeAuthorization(
    query: StravaCallbackQuery,
    now = new Date(),
  ): Promise<string | null> {
    if (!query.state) return null;
    const state = await this.strava.takeState(hashState(query.state));
    if (!state) return null;
    const outcome = await this.linkFromCallback(state.playerId, query, state.expiresAt, now);
    return returnWith(state.returnUrl, outcome);
  }

  private async linkFromCallback(
    playerId: string,
    query: StravaCallbackQuery,
    expiresAt: Date,
    now: Date,
  ): Promise<StravaAuthOutcome> {
    if (expiresAt.getTime() < now.getTime()) return 'expired';
    if (query.error || !query.code) return 'denied';
    if (!grantsActivityRead(query.scope)) return 'missing-scope';
    try {
      const cipher = this.requireAvailable();
      const grant = await this.api.exchangeCode(query.code);
      await this.strava.link({
        playerId,
        athleteId: grant.athleteId,
        athleteName: grant.athleteName,
        scope: query.scope ?? STRAVA_SCOPE,
        accessToken: cipher.encrypt(grant.accessToken),
        refreshToken: cipher.encrypt(grant.refreshToken),
        expiresAt: grant.expiresAt,
      });
    } catch (error) {
      if (error instanceof AthleteAlreadyLinkedError) return 'already-linked';
      this.logger.warn(`Liaison Strava impossible : ${String(error)}`);
      return 'error';
    }
    // Premières sorties importées tout de suite ; un échec n'annule pas la liaison.
    await this.sync(playerId, now).catch((error: unknown) =>
      this.logger.warn(`Première synchronisation Strava impossible : ${String(error)}`),
    );
    return 'connected';
  }

  // --- Jetons ----------------------------------------------------------------

  /**
   * Jeton d'accès valable, rafraîchi au besoin. Accès révoqué sur Strava : la
   * liaison est effacée et `StravaRevokedError` est levée.
   */
  async accessToken(connection: ConnectionRecord, now = new Date()): Promise<string> {
    const cipher = this.requireAvailable();
    if (connection.expiresAt.getTime() - now.getTime() > REFRESH_MARGIN_MS) {
      return cipher.decrypt(connection.accessToken);
    }
    try {
      const tokens = await this.api.refresh(cipher.decrypt(connection.refreshToken));
      await this.strava.saveTokens(connection.playerId, {
        accessToken: cipher.encrypt(tokens.accessToken),
        refreshToken: cipher.encrypt(tokens.refreshToken),
        expiresAt: tokens.expiresAt,
      });
      return tokens.accessToken;
    } catch (error) {
      if (error instanceof StravaApiError && error.revoked) {
        await this.strava.unlink(connection.playerId);
        throw new StravaRevokedError();
      }
      throw error;
    }
  }

  // --- Synchronisation -------------------------------------------------------

  /** Met en file les sorties Strava récentes (fenêtre d'import : 30 jours). */
  async sync(playerId: string, now = new Date()): Promise<number> {
    this.requireAvailable();
    const connection = await this.strava.findConnection(playerId);
    if (!connection) throw notConnected();
    let token: string;
    try {
      token = await this.accessToken(connection, now);
    } catch (error) {
      if (error instanceof StravaRevokedError) throw notConnected();
      throw error;
    }
    const after = new Date(now.getTime() - RULES.import.maxAgeDays * 24 * 3600 * 1000);
    let activities: StravaActivitySummary[];
    try {
      activities = await this.api.listActivities(token, after, SYNC_PAGE);
    } catch (error) {
      if (!(error instanceof StravaApiError)) throw error;
      if (error.revoked) {
        await this.strava.unlink(playerId);
        throw notConnected();
      }
      // Strava en panne, limite de débit, application suspendue (403 « Inactive »)…
      this.logger.warn(`Synchronisation Strava impossible : ${error.message}`);
      throw new AppError(
        StravaErrorCode.Unavailable,
        503,
        'Strava ne répond pas pour le moment. Réessayez plus tard.',
      );
    }
    const queued = await this.strava.enqueue(
      playerId,
      activities.filter((activity) => importableKind(activity) !== null).map((a) => a.id),
    );
    await this.strava.touchSync(playerId, now);
    return queued;
  }

  /** Révoque l'accès chez Strava (au mieux) puis efface la liaison. Idempotent. */
  async disconnect(playerId: string, now = new Date()): Promise<void> {
    const connection = await this.strava.findConnection(playerId);
    if (!connection) return;
    if (this.cipher) {
      try {
        await this.api.deauthorize(await this.accessToken(connection, now));
      } catch (error) {
        // Hors ligne, ou déjà révoqué : on efface quand même de notre côté.
        if (!(error instanceof StravaRevokedError)) {
          this.logger.warn(`Révocation Strava impossible : ${String(error)}`);
        }
      }
    }
    await this.strava.unlink(playerId);
  }

  // --- Webhooks --------------------------------------------------------------

  verifyChallenge(verifyToken: string): boolean {
    const expected = this.env.STRAVA_WEBHOOK_VERIFY_TOKEN;
    return Boolean(expected) && verifyToken === expected;
  }

  /**
   * Évènement Strava. Les webhooks ne sont pas signés : un évènement ne fait
   * jamais que demander à Strava ce qui a changé, avec le jeton du joueur. Un
   * faux évènement ne peut donc ni inventer une sortie ni délier un compte.
   */
  async handleEvent(event: StravaWebhookEvent, now = new Date()): Promise<void> {
    const subscription = this.env.STRAVA_WEBHOOK_SUBSCRIPTION_ID;
    if (!this.available || (subscription && event.subscription_id !== subscription)) return;
    const connection = await this.strava.findByAthlete(BigInt(event.owner_id));
    if (!connection) return;

    if (event.object_type === 'activity' && event.aspect_type === 'create') {
      await this.strava.enqueue(connection.playerId, [BigInt(event.object_id)]);
      return;
    }
    if (event.object_type === 'athlete' && event.updates?.authorized === 'false') {
      // Vérifié auprès de Strava : un rafraîchissement refusé confirme la révocation.
      try {
        await this.accessToken({ ...connection, expiresAt: now }, now);
      } catch (error) {
        if (!(error instanceof StravaRevokedError)) {
          this.logger.warn(`Révocation Strava non vérifiée : ${String(error)}`);
        }
      }
    }
    // Activité modifiée ou supprimée sur Strava : la sortie RunMon reste telle quelle.
  }
}
