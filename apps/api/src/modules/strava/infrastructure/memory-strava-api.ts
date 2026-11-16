import type { StravaStreams } from '../domain/strava-rules.js';
import {
  type StravaActivitySummary,
  StravaApi,
  StravaApiError,
  type StravaGrant,
  type StravaTokens,
} from './strava-api.js';

interface FakeAthlete {
  id: bigint;
  name: string;
  activities: Map<bigint, { summary: StravaActivitySummary; streams: StravaStreams }>;
}

/**
 * Faux Strava pour les tests (`STRAVA_TRANSPORT=memory`, interdit en staging et
 * production). Un code d'autorisation `code-<athlète>` relie l'athlète ; les
 * jetons valent `access-<athlète>-<n>`.
 */
export class MemoryStravaApi extends StravaApi {
  private readonly athletes = new Map<bigint, FakeAthlete>();
  private readonly accessTokens = new Map<string, bigint>();
  private readonly refreshTokens = new Map<string, bigint>();
  private issued = 0;
  /** Jetons révoqués par le joueur sur Strava. */
  readonly revoked = new Set<bigint>();
  readonly deauthorized: bigint[] = [];
  /** Prochaine erreur à renvoyer, comme une limite de débit (429). */
  failNext: number | null = null;

  athlete(id: number, name = 'Coureur Strava'): FakeAthlete {
    const key = BigInt(id);
    const existing = this.athletes.get(key);
    if (existing) return existing;
    const created: FakeAthlete = { id: key, name, activities: new Map() };
    this.athletes.set(key, created);
    return created;
  }

  addActivity(
    athleteId: number,
    summary: Omit<StravaActivitySummary, 'id'> & { id: number },
    streams: StravaStreams,
  ): void {
    this.athlete(athleteId).activities.set(BigInt(summary.id), {
      summary: { ...summary, id: BigInt(summary.id) },
      streams,
    });
  }

  private issue(athleteId: bigint, expiresAt: Date): StravaTokens {
    this.issued += 1;
    const tokens = {
      accessToken: `access-${athleteId}-${this.issued}`,
      refreshToken: `refresh-${athleteId}-${this.issued}`,
      expiresAt,
    };
    this.accessTokens.set(tokens.accessToken, athleteId);
    this.refreshTokens.set(tokens.refreshToken, athleteId);
    return tokens;
  }

  /** Durée de vie des prochains jetons (6 h par défaut, comme Strava). */
  tokenTtlMs = 6 * 3600 * 1000;

  private failure(): void {
    if (this.failNext !== null) {
      const status = this.failNext;
      this.failNext = null;
      throw new StravaApiError(status, `Strava : HTTP ${status}`);
    }
  }

  private owner(accessToken: string): FakeAthlete {
    this.failure();
    const id = this.accessTokens.get(accessToken);
    const athlete = id === undefined ? undefined : this.athletes.get(id);
    if (!athlete || this.revoked.has(athlete.id)) throw new StravaApiError(401, 'Unauthorized');
    return athlete;
  }

  exchangeCode(code: string): Promise<StravaGrant> {
    const match = /^code-(\d+)$/.exec(code);
    if (!match?.[1]) return Promise.reject(new StravaApiError(400, 'Bad Request'));
    const athlete = this.athlete(Number(match[1]));
    const tokens = this.issue(athlete.id, new Date(Date.now() + this.tokenTtlMs));
    return Promise.resolve({ ...tokens, athleteId: athlete.id, athleteName: athlete.name });
  }

  refresh(refreshToken: string): Promise<StravaTokens> {
    const id = this.refreshTokens.get(refreshToken);
    if (id === undefined || this.revoked.has(id)) {
      return Promise.reject(new StravaApiError(400, 'Bad Request'));
    }
    return Promise.resolve(this.issue(id, new Date(Date.now() + this.tokenTtlMs)));
  }

  deauthorize(accessToken: string): Promise<void> {
    const athlete = this.owner(accessToken);
    this.deauthorized.push(athlete.id);
    this.revoked.add(athlete.id);
    return Promise.resolve();
  }

  listActivities(accessToken: string, after: Date, perPage: number) {
    const athlete = this.owner(accessToken);
    return Promise.resolve(
      [...athlete.activities.values()]
        .map((activity) => activity.summary)
        .filter((summary) => summary.startDate.getTime() > after.getTime())
        .sort((a, b) => b.startDate.getTime() - a.startDate.getTime())
        .slice(0, perPage),
    );
  }

  private find(accessToken: string, id: bigint) {
    const activity = this.owner(accessToken).activities.get(id);
    if (!activity) throw new StravaApiError(404, 'Record Not Found');
    return activity;
  }

  getActivity(accessToken: string, id: bigint) {
    try {
      return Promise.resolve(this.find(accessToken, id).summary);
    } catch (error) {
      return Promise.reject(error instanceof Error ? error : new Error(String(error)));
    }
  }

  getStreams(accessToken: string, id: bigint) {
    try {
      return Promise.resolve(this.find(accessToken, id).streams);
    } catch (error) {
      return Promise.reject(error instanceof Error ? error : new Error(String(error)));
    }
  }
}
