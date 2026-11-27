import { z } from 'zod';
import type { StravaStreams } from '../domain/strava-rules.js';
import {
  type StravaActivitySummary,
  StravaApi,
  StravaApiError,
  type StravaGrant,
  type StravaTokens,
} from './strava-api.js';

const OAUTH_URL = 'https://www.strava.com/oauth';
const API_URL = 'https://www.strava.com/api/v3';
const TIMEOUT_MS = 15_000;

/** Corps d'erreur de Strava : `{ message, errors: [{ resource, field, code }] }`. */
const errorBodySchema = z.object({
  errors: z.array(z.object({ resource: z.string(), field: z.string(), code: z.string() })).max(5),
});

/**
 * Raison donnée par Strava (« Application Status Inactive »…), pour les logs. Seuls les
 * champs structurés sont gardés : rien du corps brut, qui pourrait contenir des données.
 */
async function stravaReason(response: Response): Promise<string | null> {
  try {
    const parsed = errorBodySchema.safeParse(await response.json());
    if (!parsed.success || parsed.data.errors.length === 0) return null;
    return parsed.data.errors
      .map((e) => `${e.resource} ${e.field} ${e.code}`.slice(0, 100))
      .join(', ');
  } catch {
    return null;
  }
}

const tokensSchema = z.object({
  access_token: z.string().min(1),
  refresh_token: z.string().min(1),
  /** Secondes depuis l'époque Unix. */
  expires_at: z.number().int(),
});

const grantSchema = tokensSchema.extend({
  athlete: z.object({
    id: z.number().int(),
    firstname: z.string().nullish(),
    lastname: z.string().nullish(),
  }),
});

const activitySchema = z.object({
  id: z.number().int(),
  sport_type: z.string().optional(),
  type: z.string().optional(),
  start_date: z.iso.datetime(),
  manual: z.boolean().optional(),
  trainer: z.boolean().optional(),
});

const streamsSchema = z.object({
  time: z.object({ data: z.array(z.number()) }).optional(),
  latlng: z.object({ data: z.array(z.tuple([z.number(), z.number()])) }).optional(),
  altitude: z.object({ data: z.array(z.number()) }).optional(),
});

function toTokens(raw: z.infer<typeof tokensSchema>): StravaTokens {
  return {
    accessToken: raw.access_token,
    refreshToken: raw.refresh_token,
    expiresAt: new Date(raw.expires_at * 1000),
  };
}

function toSummary(raw: z.infer<typeof activitySchema>): StravaActivitySummary {
  return {
    id: BigInt(raw.id),
    sportType: raw.sport_type ?? raw.type ?? 'Unknown',
    startDate: new Date(raw.start_date),
    manual: raw.manual ?? false,
    trainer: raw.trainer ?? false,
  };
}

/** API Strava v3 et OAuth 2.0 (ADR 0026). */
export class HttpStravaApi extends StravaApi {
  constructor(
    private readonly clientId: string,
    private readonly clientSecret: string,
    private readonly fetchFn: typeof fetch = fetch,
  ) {
    super();
  }

  private async call<T>(url: string, init: RequestInit, schema: z.ZodType<T>): Promise<T> {
    let response: Response;
    try {
      response = await this.fetchFn(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
    } catch (error) {
      throw new StravaApiError(0, error instanceof Error ? error.message : 'Strava injoignable');
    }
    if (!response.ok) {
      const reason = await stravaReason(response);
      throw new StravaApiError(
        response.status,
        `Strava : HTTP ${response.status}${reason ? ` (${reason})` : ''}`,
      );
    }
    const parsed = schema.safeParse(await response.json());
    if (!parsed.success) throw new StravaApiError(502, 'Strava : réponse inattendue');
    return parsed.data;
  }

  private oauth<T>(path: string, body: Record<string, string>, schema: z.ZodType<T>) {
    return this.call(
      `${OAUTH_URL}/${path}`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify(body),
      },
      schema,
    );
  }

  private get<T>(path: string, accessToken: string, schema: z.ZodType<T>) {
    return this.call(
      `${API_URL}${path}`,
      { headers: { authorization: `Bearer ${accessToken}`, accept: 'application/json' } },
      schema,
    );
  }

  async exchangeCode(code: string): Promise<StravaGrant> {
    const raw = await this.oauth(
      'token',
      {
        client_id: this.clientId,
        client_secret: this.clientSecret,
        code,
        grant_type: 'authorization_code',
      },
      grantSchema,
    );
    const name = [raw.athlete.firstname, raw.athlete.lastname].filter(Boolean).join(' ').trim();
    return { ...toTokens(raw), athleteId: BigInt(raw.athlete.id), athleteName: name || null };
  }

  async refresh(refreshToken: string): Promise<StravaTokens> {
    return toTokens(
      await this.oauth(
        'token',
        {
          client_id: this.clientId,
          client_secret: this.clientSecret,
          refresh_token: refreshToken,
          grant_type: 'refresh_token',
        },
        tokensSchema,
      ),
    );
  }

  async deauthorize(accessToken: string): Promise<void> {
    await this.oauth('deauthorize', { access_token: accessToken }, z.unknown());
  }

  async listActivities(accessToken: string, after: Date, perPage: number) {
    const query = `after=${Math.floor(after.getTime() / 1000)}&per_page=${perPage}`;
    const raw = await this.get(
      `/athlete/activities?${query}`,
      accessToken,
      z.array(activitySchema),
    );
    return raw.map(toSummary);
  }

  async getActivity(accessToken: string, id: bigint) {
    return toSummary(await this.get(`/activities/${id}`, accessToken, activitySchema));
  }

  async getStreams(accessToken: string, id: bigint): Promise<StravaStreams> {
    const raw = await this.get(
      `/activities/${id}/streams?keys=time,latlng,altitude&key_by_type=true`,
      accessToken,
      streamsSchema,
    );
    return {
      time: raw.time?.data ?? [],
      latlng: raw.latlng?.data ?? [],
      altitude: raw.altitude?.data ?? null,
    };
  }
}
