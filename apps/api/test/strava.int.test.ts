import type { NestExpressApplication } from '@nestjs/platform-express';
import {
  activityListResponseSchema,
  startStravaAuthResponseSchema,
  stravaStatusSchema,
  stravaSyncResponseSchema,
} from '@runmon/contracts';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/common/database/prisma.service.js';
import { MemoryStravaApi, StravaApi, StravaImporter } from '../src/modules/strava/index.js';
import { errorCode, signUp } from './helpers.js';
import { createTestApp } from './test-app.js';

type Client = Awaited<ReturnType<typeof signUp>>;

const DAY_MS = 24 * 3600 * 1000;

/** Flux Strava d'un aller-retour de 1,2 km à 10 km/h, vers le nord. */
function streams(lon: number) {
  const stepM = (10 / 3.6) * 5;
  const half = Math.round(600 / stepM);
  const count = half * 2 + 1;
  return {
    time: Array.from({ length: count }, (_, i) => i * 5),
    latlng: Array.from({ length: count }, (_, i): [number, number] => {
      const along = i <= half ? i : 2 * half - i;
      return [43 + (along * stepM) / 111_195, lon];
    }),
    altitude: Array.from({ length: count }, () => 50),
  };
}

/** 8 h UTC, `daysAgo` jours avant aujourd'hui. */
function daysAgo(days: number): Date {
  return new Date(Math.floor(Date.now() / DAY_MS) * DAY_MS - days * DAY_MS + 8 * 3600 * 1000);
}

describe('Import Strava', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let strava: MemoryStravaApi;
  let importer: StravaImporter;
  let nextAthlete = 9_000;
  let nextActivity = 50_000;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    importer = app.get(StravaImporter);
    const api = app.get(StravaApi);
    if (!(api instanceof MemoryStravaApi)) throw new Error('STRAVA_TRANSPORT=memory attendu');
    strava = api;
  });

  afterAll(async () => {
    await app.close();
  });

  async function player(name = 'Ada') {
    const client = await signUp(app, name);
    await client.post('/api/v1/player/starter').send({ speciesId: 'aquajet' }).expect(201);
    return client;
  }

  function addRun(athleteId: number, startDate: Date, sportType = 'Run', manual = false) {
    nextActivity += 1;
    strava.addActivity(
      athleteId,
      { id: nextActivity, sportType, startDate, manual, trainer: false },
      streams(5 + (nextActivity % 100) / 100),
    );
    return nextActivity;
  }

  async function authorize(client: Client): Promise<URL> {
    const res = await client
      .post('/api/v1/strava/authorize')
      .send({ returnUrl: 'runmon://strava' })
      .expect(200);
    return new URL(startStravaAuthResponseSchema.parse(res.body).authorizeUrl);
  }

  /** Le navigateur revient de Strava ; renvoie l'adresse de retour vers l'app. */
  async function callback(state: string, query: Record<string, string>) {
    const res = await request(app.getHttpServer())
      .get('/api/v1/strava/callback')
      .query({ state, ...query });
    return res;
  }

  async function connect(client: Client, athleteId: number) {
    const url = await authorize(client);
    const res = await callback(url.searchParams.get('state') ?? '', {
      code: `code-${athleteId}`,
      scope: 'read,activity:read_all',
    });
    expect(res.status).toBe(302);
    return res.headers.location;
  }

  async function status(client: Client) {
    return stravaStatusSchema.parse((await client.get('/api/v1/strava').expect(200)).body);
  }

  async function stravaActivities(client: Client) {
    const list = activityListResponseSchema.parse(
      (await client.get('/api/v1/activities').expect(200)).body,
    );
    return list.items.filter((item) => item.source === 'strava');
  }

  it('relie un compte par OAuth, puis importe ses courses récentes avec leur trace', async () => {
    const ada = await player();
    const athleteId = (nextAthlete += 1);
    const run = addRun(athleteId, daysAgo(2));
    addRun(athleteId, daysAgo(3), 'Ride');
    addRun(athleteId, daysAgo(4), 'Run', true);
    addRun(athleteId, daysAgo(40));
    expect(await status(ada)).toMatchObject({ available: true, connected: false });

    const url = await authorize(ada);
    expect(url.origin + url.pathname).toBe('https://www.strava.com/oauth/authorize');
    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      client_id: '4242',
      redirect_uri: 'http://api.test/api/v1/strava/callback',
      response_type: 'code',
      scope: 'activity:read_all',
    });
    const state = url.searchParams.get('state') ?? '';
    const back = await callback(state, {
      code: `code-${athleteId}`,
      scope: 'read,activity:read_all',
    });
    expect(back.status).toBe(302);
    expect(back.headers.location).toBe('runmon://strava?status=connected');
    // Un `state` ne sert qu'une fois.
    expect((await callback(state, { code: `code-${athleteId}` })).status).toBe(400);

    // Les jetons sont chiffrés en base.
    const stored = await prisma.stravaConnection.findUniqueOrThrow({
      where: { playerId: ada.user.id },
    });
    expect(stored.accessToken).not.toContain('access-');

    // À la liaison, seule la course de moins de 30 jours, avec une trace, est en file.
    expect(await status(ada)).toMatchObject({
      connected: true,
      athleteName: 'Coureur Strava',
      pendingImports: 1,
    });
    expect(await importer.run()).toMatchObject({ imported: 1 });
    const [imported] = await stravaActivities(ada);
    expect(imported).toMatchObject({ source: 'strava', kind: 'run', status: 'accepted' });
    expect(imported?.distanceM).toBeGreaterThan(1_000);
    expect(
      await prisma.stravaImport.findFirstOrThrow({
        where: { playerId: ada.user.id, stravaActivityId: BigInt(run) },
      }),
    ).toMatchObject({ status: 'done', activityId: imported?.id });

    // Synchroniser de nouveau n'importe rien deux fois.
    expect(
      stravaSyncResponseSchema.parse((await ada.post('/api/v1/strava/sync').expect(200)).body),
    ).toEqual({ queued: 0 });
  });

  it('refuse les adresses de retour étrangères et gère refus et portée insuffisante', async () => {
    const ada = await player();
    const foreign = await ada
      .post('/api/v1/strava/authorize')
      .send({ returnUrl: 'https://evil.example/' });
    expect(foreign.status).toBe(400);
    expect(errorCode(foreign.body)).toBe('STRAVA_INVALID_RETURN_URL');
    expect((await callback('inconnu', { code: 'code-1' })).status).toBe(400);

    const denied = await authorize(ada);
    expect(
      (await callback(denied.searchParams.get('state') ?? '', { error: 'access_denied' })).headers
        .location,
    ).toBe('runmon://strava?status=denied');
    const narrow = await authorize(ada);
    expect(
      (
        await callback(narrow.searchParams.get('state') ?? '', {
          code: `code-${(nextAthlete += 1)}`,
          scope: 'read',
        })
      ).headers.location,
    ).toBe('runmon://strava?status=missing-scope');
    expect((await status(ada)).connected).toBe(false);
  });

  it('ne relie un compte Strava qu’à un seul joueur', async () => {
    const athleteId = (nextAthlete += 1);
    const ada = await player('Ada');
    const eve = await player('Eve');
    expect(await connect(ada, athleteId)).toBe('runmon://strava?status=connected');
    expect(await connect(eve, athleteId)).toBe('runmon://strava?status=already-linked');
    expect((await status(eve)).connected).toBe(false);
  });

  it('importe à l’arrivée d’un webhook, et ignore les évènements étrangers', async () => {
    const ada = await player();
    const athleteId = (nextAthlete += 1);
    await connect(ada, athleteId);
    await importer.run();
    const server = app.getHttpServer();

    await request(server)
      .get('/api/v1/strava/webhook')
      .query({ 'hub.mode': 'subscribe', 'hub.challenge': 'abc', 'hub.verify_token': 'faux' })
      .expect(403);
    const challenge = await request(server)
      .get('/api/v1/strava/webhook')
      .query({
        'hub.mode': 'subscribe',
        'hub.challenge': 'abc',
        'hub.verify_token': 'verification-test',
      })
      .expect(200);
    expect(challenge.body).toEqual({ 'hub.challenge': 'abc' });

    const event = (objectId: number, subscription = 777) => ({
      object_type: 'activity',
      object_id: objectId,
      aspect_type: 'create',
      owner_id: athleteId,
      subscription_id: subscription,
      event_time: Math.floor(Date.now() / 1000),
    });
    const fresh = addRun(athleteId, daysAgo(0));
    await request(server).post('/api/v1/strava/webhook').send(event(fresh, 999)).expect(200);
    expect((await status(ada)).pendingImports).toBe(0);
    await request(server).post('/api/v1/strava/webhook').send(event(fresh)).expect(200);
    await request(server).post('/api/v1/strava/webhook').send(event(fresh)).expect(200);
    expect((await status(ada)).pendingImports).toBe(1);
    expect(await importer.run()).toMatchObject({ imported: 1 });
    expect(await stravaActivities(ada)).toHaveLength(1);
    // La notification d'import attend un appareil ; sans appareil, rien n'est mis en file.
    expect(await prisma.pushNotification.count({ where: { playerId: ada.user.id } })).toBe(0);

    // Trop ancienne : écartée, sans erreur.
    const old = addRun(athleteId, daysAgo(45));
    await request(server).post('/api/v1/strava/webhook').send(event(old)).expect(200);
    expect(await importer.run()).toMatchObject({ skipped: 1 });
  });

  it('rafraîchit un jeton expiré et patiente après une limite de débit', async () => {
    const ada = await player();
    const athleteId = (nextAthlete += 1);
    await connect(ada, athleteId);
    await prisma.stravaConnection.update({
      where: { playerId: ada.user.id },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    addRun(athleteId, daysAgo(1));
    await ada.post('/api/v1/strava/sync').expect(200);

    strava.failNext = 429;
    expect(await importer.run()).toMatchObject({ retried: 1 });
    // Pause de 15 minutes : rien n'est repris tout de suite.
    expect(await importer.run()).toMatchObject({ imported: 0, retried: 0 });
    expect(await importer.run(new Date(Date.now() + 16 * 60 * 1000))).toMatchObject({
      imported: 1,
    });
    const refreshed = await prisma.stravaConnection.findUniqueOrThrow({
      where: { playerId: ada.user.id },
    });
    expect(refreshed.expiresAt.getTime()).toBeGreaterThan(Date.now());
  });

  it('répond 503 quand Strava refuse la synchronisation, et délie si le jeton est révoqué', async () => {
    const ada = await player();
    await connect(ada, (nextAthlete += 1));

    // Application Strava suspendue (403 « Inactive »), panne… : la liaison reste.
    strava.failNext = 403;
    const refused = await ada.post('/api/v1/strava/sync');
    expect(refused.status).toBe(503);
    expect(errorCode(refused.body)).toBe('STRAVA_UNAVAILABLE');
    expect((await status(ada)).connected).toBe(true);

    strava.failNext = 401;
    const revoked = await ada.post('/api/v1/strava/sync');
    expect(revoked.status).toBe(409);
    expect(errorCode(revoked.body)).toBe('STRAVA_NOT_CONNECTED');
    expect((await status(ada)).connected).toBe(false);
  });

  it('délie le compte à la demande, ou quand Strava confirme une révocation', async () => {
    const ada = await player('Ada');
    const eve = await player('Eve');
    const adaAthlete = (nextAthlete += 1);
    const eveAthlete = (nextAthlete += 1);
    await connect(ada, adaAthlete);
    await connect(eve, eveAthlete);
    const deauth = (owner: number) =>
      request(app.getHttpServer())
        .post('/api/v1/strava/webhook')
        .send({
          object_type: 'athlete',
          object_id: owner,
          aspect_type: 'update',
          owner_id: owner,
          subscription_id: 777,
          event_time: Math.floor(Date.now() / 1000),
          updates: { authorized: 'false' },
        })
        .expect(200);

    // Un faux évènement de révocation ne délie rien : Strava accepte encore le jeton.
    await deauth(eveAthlete);
    expect((await status(eve)).connected).toBe(true);
    strava.revoked.add(BigInt(eveAthlete));
    await deauth(eveAthlete);
    expect((await status(eve)).connected).toBe(false);

    await ada.delete('/api/v1/strava').expect(204);
    expect(strava.deauthorized).toContain(BigInt(adaAthlete));
    expect((await status(ada)).connected).toBe(false);
    await ada.delete('/api/v1/strava').expect(204);
    const sync = await ada.post('/api/v1/strava/sync');
    expect(sync.status).toBe(409);
    expect(errorCode(sync.body)).toBe('STRAVA_NOT_CONNECTED');
  });
});
