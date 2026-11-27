import { randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { HttpStravaApi } from './http-strava-api.js';
import { StravaApiError } from './strava-api.js';
import { TokenCipher } from './token-cipher.js';

interface Call {
  url: string;
  init: RequestInit | undefined;
}

function fakeFetch(respond: (url: string) => Response) {
  const calls: Call[] = [];
  const fn: typeof fetch = (input, init) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    calls.push({ url, init });
    return Promise.resolve(respond(url));
  };
  return { fn, calls };
}

describe('HttpStravaApi', () => {
  it('échange le code contre des jetons et l’athlète', async () => {
    const { fn, calls } = fakeFetch(() =>
      Response.json({
        access_token: 'a',
        refresh_token: 'r',
        expires_at: 1_800_000_000,
        athlete: { id: 42, firstname: 'Ada', lastname: 'L.' },
      }),
    );
    const grant = await new HttpStravaApi('123', 'secret', fn).exchangeCode('the-code');
    expect(grant).toEqual({
      accessToken: 'a',
      refreshToken: 'r',
      expiresAt: new Date(1_800_000_000 * 1000),
      athleteId: 42n,
      athleteName: 'Ada L.',
    });
    expect(calls[0]?.url).toBe('https://www.strava.com/oauth/token');
    expect(JSON.parse(String(calls[0]?.init?.body as string))).toMatchObject({
      client_id: '123',
      code: 'the-code',
      grant_type: 'authorization_code',
    });
  });

  it('lit les activités et les flux, jeton en en-tête', async () => {
    const { fn, calls } = fakeFetch((url) =>
      url.includes('/streams')
        ? Response.json({
            time: { data: [0, 5] },
            latlng: {
              data: [
                [48.8, 2.3],
                [48.81, 2.3],
              ],
            },
          })
        : Response.json([
            {
              id: 99,
              sport_type: 'TrailRun',
              start_date: '2026-11-15T07:00:00Z',
              manual: false,
              trainer: false,
            },
          ]),
    );
    const api = new HttpStravaApi('123', 'secret', fn);
    const [activity] = await api.listActivities('tok', new Date(1_000_000_000_000), 30);
    expect(activity).toMatchObject({ id: 99n, sportType: 'TrailRun', manual: false });
    expect(calls[0]?.url).toBe(
      'https://www.strava.com/api/v3/athlete/activities?after=1000000000&per_page=30',
    );
    expect((calls[0]?.init?.headers as Record<string, string>).authorization).toBe('Bearer tok');
    const streams = await api.getStreams('tok', 99n);
    expect(streams).toEqual({
      time: [0, 5],
      latlng: [
        [48.8, 2.3],
        [48.81, 2.3],
      ],
      altitude: null,
    });
  });

  it('signale les erreurs de Strava avec leur statut', async () => {
    const limited = fakeFetch(() => new Response('', { status: 429 }));
    const error = await new HttpStravaApi('1', 's', limited.fn)
      .getActivity('tok', 1n)
      .catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(StravaApiError);
    expect((error as StravaApiError).rateLimited).toBe(true);
    const revoked = fakeFetch(() => new Response('', { status: 401 }));
    await expect(new HttpStravaApi('1', 's', revoked.fn).refresh('r')).rejects.toMatchObject({
      revoked: true,
    });
  });

  it('garde la raison structurée donnée par Strava', async () => {
    const inactive = fakeFetch(
      () =>
        new Response(
          JSON.stringify({
            message: 'Forbidden',
            errors: [{ resource: 'Application', field: 'Status', code: 'Inactive' }],
          }),
          { status: 403 },
        ),
    );
    await expect(
      new HttpStravaApi('1', 's', inactive.fn).listActivities('tok', new Date(0), 30),
    ).rejects.toMatchObject({
      status: 403,
      message: 'Strava : HTTP 403 (Application Status Inactive)',
    });
  });
});

describe('TokenCipher', () => {
  it('chiffre de façon réversible, différemment à chaque fois, et détecte une altération', () => {
    const cipher = new TokenCipher(randomBytes(32).toString('base64'));
    const sealed = cipher.encrypt('jeton-secret');
    expect(sealed).not.toContain('jeton-secret');
    expect(cipher.encrypt('jeton-secret')).not.toBe(sealed);
    expect(cipher.decrypt(sealed)).toBe('jeton-secret');
    const parts = sealed.split(':');
    const tampered = [...parts.slice(0, 3), Buffer.from('autre').toString('base64')].join(':');
    expect(() => cipher.decrypt(tampered)).toThrow();
    expect(() => new TokenCipher(randomBytes(16).toString('base64'))).toThrow();
  });
});
