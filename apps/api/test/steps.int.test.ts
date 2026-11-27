import { randomUUID } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import {
  activityResultSchema,
  missionListResponseSchema,
  playerSchema,
  StepsErrorCode,
  stepsStatusSchema,
  stepsSyncResponseSchema,
} from '@runmon/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/common/database/prisma.service.js';
import { errorCode, signUp } from './helpers.js';
import { createTestApp } from './test-app.js';

type Client = Awaited<ReturnType<typeof signUp>>;

const HOUR_MS = 3600 * 1000;
const DAY_MS = 24 * HOUR_MS;

/** Début de l'heure `h` de la veille (UTC) : toujours dans la fenêtre acceptée. */
function yesterdayAt(h: number): number {
  return Math.floor(Date.now() / DAY_MS) * DAY_MS - DAY_MS + h * HOUR_MS;
}

const hour = (ms: number, count: number) => ({ hourStart: new Date(ms).toISOString(), count });

describe('Pas quotidiens (ADR 0028)', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await app.close();
  });

  async function player(name = 'Ada', enabled = true) {
    const client = await signUp(app, name);
    await client.post('/api/v1/player/starter').send({ speciesId: 'aquajet' }).expect(201);
    if (enabled) await client.put('/api/v1/steps/settings').send({ enabled: true }).expect(200);
    return client;
  }

  async function sync(client: Client, hours: { hourStart: string; count: number }[]) {
    const res = await client.post('/api/v1/steps/sync').send({ hours }).expect(200);
    return stepsSyncResponseSchema.parse(res.body);
  }

  async function activeXp(client: Client) {
    const active = await prisma.creature.findFirst({
      where: { ownerId: client.user.id, isActive: true },
    });
    if (!active) throw new Error('créature active attendue');
    return active.xp;
  }

  async function homeXpToday(client: Client) {
    return playerSchema.parse((await client.get('/api/v1/player').expect(200)).body).homeXp.today;
  }

  describe('activation', () => {
    it('est désactivée par défaut, et la synchronisation est alors refusée', async () => {
      const client = await player('Ada', false);
      const status = stepsStatusSchema.parse((await client.get('/api/v1/steps').expect(200)).body);
      expect(status).toMatchObject({ enabled: false, enabledAt: null, today: { steps: 0, xp: 0 } });
      const res = await client
        .post('/api/v1/steps/sync')
        .send({ hours: [hour(yesterdayAt(9), 5_000)] })
        .expect(409);
      expect(errorCode(res.body)).toBe(StepsErrorCode.Disabled);
    });

    it('demande un starter pour activer ou synchroniser', async () => {
      const client = await signUp(app, 'Sans starter');
      expect(
        stepsStatusSchema.parse((await client.get('/api/v1/steps').expect(200)).body).enabled,
      ).toBe(false);
      await client.put('/api/v1/steps/settings').send({ enabled: true }).expect(409);
      await client
        .post('/api/v1/steps/sync')
        .send({ hours: [hour(yesterdayAt(9), 5_000)] })
        .expect(409);
    });

    it('garde la date d’activation quand on réactive', async () => {
      const client = await player();
      const first = stepsStatusSchema.parse((await client.get('/api/v1/steps').expect(200)).body);
      const again = stepsStatusSchema.parse(
        (await client.put('/api/v1/steps/settings').send({ enabled: true }).expect(200)).body,
      );
      expect(first.enabled).toBe(true);
      expect(again.enabledAt).toBe(first.enabledAt);
    });

    it('supprime les pas reçus à la désactivation, sans reprendre l’XP', async () => {
      const client = await player();
      await sync(client, [hour(yesterdayAt(9), 5_000)]);
      const xp = await activeXp(client);
      const status = stepsStatusSchema.parse(
        (await client.put('/api/v1/steps/settings').send({ enabled: false }).expect(200)).body,
      );
      expect(status.enabled).toBe(false);
      expect(await prisma.stepHour.count({ where: { playerId: client.user.id } })).toBe(0);
      expect(await activeXp(client)).toBe(xp);
    });
  });

  describe('crédit', () => {
    it('donne 1 XP pour 5 pas à la créature active, une seule fois', async () => {
      const client = await player();
      const before = await activeXp(client);
      const body = [hour(yesterdayAt(9), 3_000), hour(yesterdayAt(10), 2_000)];
      expect((await sync(client, body)).xpGranted).toBe(1_000);
      expect(await activeXp(client)).toBe(before + 1_000);
      expect(await homeXpToday(client)).toBe(1_000);

      // Requête rejouée : rien de plus.
      expect((await sync(client, body)).xpGranted).toBe(0);
      expect(await activeXp(client)).toBe(before + 1_000);
    });

    it('ne crédite que la différence quand une heure augmente, et ignore une baisse', async () => {
      const client = await player();
      expect((await sync(client, [hour(yesterdayAt(9), 1_000)])).xpGranted).toBe(200);
      expect((await sync(client, [hour(yesterdayAt(9), 500)])).xpGranted).toBe(0);
      expect((await sync(client, [hour(yesterdayAt(9), 1_500)])).xpGranted).toBe(100);
      const stored = await prisma.stepHour.findMany({ where: { playerId: client.user.id } });
      expect(stored.map((row) => row.count)).toEqual([1_500]);
    });

    it('ramène une heure à 12 000 pas et s’arrête au sous-plafond de 2 000 XP', async () => {
      const client = await player();
      const res = await sync(client, [hour(yesterdayAt(8), 900_000)]);
      expect(res.xpGranted).toBe(2_000);
      expect((await sync(client, [hour(yesterdayAt(9), 5_000)])).xpGranted).toBe(0);
      const stored = await prisma.stepHour.findFirst({ where: { playerId: client.user.id } });
      expect(stored?.count).toBe(12_000);
    });

    it('partage le plafond « Partout » du jour avec les duels et les missions', async () => {
      const client = await player();
      await prisma.ledgerEntry.create({
        data: {
          playerId: client.user.id,
          resource: 'home_xp',
          amount: 2_700,
          reason: 'test',
          key: 'test:home-xp',
        },
      });
      expect((await sync(client, [hour(yesterdayAt(9), 5_000)])).xpGranted).toBe(300);
      expect(await homeXpToday(client)).toBe(3_000);
    });

    it('ne compte pas les heures touchées par une sortie', async () => {
      const client = await player();
      const start = yesterdayAt(9) + 10 * 60 * 1000;
      const stepM = (10 / 3.6) * 5;
      const points = Array.from({ length: Math.round(3_000 / stepM) + 1 }, (_, i) => ({
        lat: 45 + (i * stepM) / 111_195,
        lon: 2.35,
        t: start + i * 5000,
        alt: 100,
        accuracy: 5,
      }));
      const run = activityResultSchema.parse(
        (
          await client
            .post('/api/v1/activities')
            .send({ clientId: randomUUID(), kind: 'run', points })
            .expect(200)
        ).body,
      );
      expect(run.activity.status).toBe('accepted');
      const res = await sync(client, [hour(yesterdayAt(9), 4_000), hour(yesterdayAt(11), 1_000)]);
      expect(res.xpGranted).toBe(200);
    });

    it('ignore les heures hors de la fenêtre de deux jours', async () => {
      const client = await player();
      const now = Date.now();
      const res = await sync(client, [
        hour(yesterdayAt(0) - HOUR_MS, 5_000),
        hour(Math.floor(now / HOUR_MS) * HOUR_MS + 2 * HOUR_MS, 5_000),
      ]);
      expect(res.xpGranted).toBe(0);
      expect(await prisma.stepHour.count({ where: { playerId: client.user.id } })).toBe(0);
    });

    it('refuse une heure qui ne commence pas pile', async () => {
      const client = await player();
      const res = await client
        .post('/api/v1/steps/sync')
        .send({ hours: [hour(yesterdayAt(9) + 60_000, 100)] })
        .expect(400);
      expect(errorCode(res.body)).toBe('VALIDATION_FAILED');
    });

    it('ne touche jamais aux pas d’un autre joueur', async () => {
      const ada = await player('Ada');
      const eve = await player('Eve');
      await sync(ada, [hour(yesterdayAt(9), 2_000)]);
      await sync(eve, [hour(yesterdayAt(9), 4_000)]);
      await eve.put('/api/v1/steps/settings').send({ enabled: false }).expect(200);
      const adaHours = await prisma.stepHour.findMany({ where: { playerId: ada.user.id } });
      expect(adaHours.map((row) => row.count)).toEqual([2_000]);
    });
  });

  describe('missions de pas', () => {
    it('avancent avec les pas du jour', async () => {
      const client = await player();
      const list = missionListResponseSchema.parse(
        (await client.get('/api/v1/missions').expect(200)).body,
      );
      const slot = list.items.find((item) => item.kind === 'home');
      if (!slot) throw new Error('mission jouable partout attendue');
      await prisma.dailyMission.updateMany({
        where: { playerId: client.user.id, slot: slot.slot },
        data: { missionId: 'steps-5k' },
      });

      const thisHour = Math.floor(Date.now() / HOUR_MS) * HOUR_MS;
      await sync(client, [hour(thisHour, 6_000)]);
      const after = missionListResponseSchema.parse(
        (await client.get('/api/v1/missions').expect(200)).body,
      );
      expect(after.items.find((item) => item.missionId === 'steps-5k')).toMatchObject({
        progress: 5_000,
        completed: true,
      });
    });
  });
});
