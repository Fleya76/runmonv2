import { randomUUID } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import {
  notificationSettingsSchema,
  PlayerErrorCode,
  playerSchema,
  type TrackPointDto,
} from '@runmon/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/common/database/prisma.service.js';
import { RemindersScheduler } from '../src/modules/player/index.js';
import { errorCode, signUp } from './helpers.js';
import { createTestApp } from './test-app.js';

type Client = Awaited<ReturnType<typeof signUp>>;
const DAY_MS = 24 * 3600 * 1000;
const ALL_ON = { battles: true, territory: true, crew: true, imports: true, reminders: true };

/** 2 km vers le nord à 10 km/h, départ à `start`. */
function track(start: number, lon: number): TrackPointDto[] {
  const stepM = (10 / 3.6) * 5;
  return Array.from({ length: Math.round(2_000 / stepM) + 1 }, (_, i) => ({
    lat: 46 + (i * stepM) / 111_195,
    lon,
    t: start + i * 5_000,
    alt: 100,
    accuracy: 5,
  }));
}

describe('Rappels et réglages des notifications (ADR 0033)', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let reminders: RemindersScheduler;
  let lon = 3;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    reminders = app.get(RemindersScheduler);
  });

  afterAll(async () => {
    await app.close();
  });

  async function player(name = 'Ada') {
    const client = await signUp(app, name);
    await client.post('/api/v1/player/starter').send({ speciesId: 'aquajet' }).expect(201);
    await client
      .put('/api/v1/notifications/devices')
      .send({ token: `ExponentPushToken[${randomUUID()}]`, platform: 'android' })
      .expect(204);
    return client;
  }

  async function runAt(client: Client, start: number) {
    lon += 0.01;
    await client
      .post('/api/v1/activities')
      .send({ clientId: randomUUID(), kind: 'run', points: track(start, lon) })
      .expect(200);
  }

  const queued = (client: Client, kind: string) =>
    prisma.pushNotification.findMany({ where: { playerId: client.user.id, kind } });

  const today = Math.floor(Date.now() / DAY_MS) * DAY_MS;
  /** Samedi à venir (ou aujourd'hui), 10 h UTC. */
  const saturday = (() => {
    const day = new Date(today).getUTCDay();
    return today + ((6 - day + 7) % 7) * DAY_MS + 10 * 3600_000;
  })();
  /** Lundi de la semaine précédant ce samedi, 9 h UTC : toujours dans le passé. */
  const previousMonday = saturday - 12 * DAY_MS - 3600_000;

  describe('réglages', () => {
    it('reçoit tout par défaut, et garde les catégories coupées', async () => {
      const ada = await player();
      const settings = notificationSettingsSchema.parse(
        (await ada.get('/api/v1/notifications/settings').expect(200)).body,
      );
      expect(settings).toEqual(ALL_ON);
      const updated = notificationSettingsSchema.parse(
        (
          await ada
            .put('/api/v1/notifications/settings')
            .send({ ...ALL_ON, reminders: false, territory: false })
            .expect(200)
        ).body,
      );
      expect(updated).toEqual({ ...ALL_ON, reminders: false, territory: false });
      expect((await ada.get('/api/v1/notifications/settings').expect(200)).body).toEqual(updated);
    });

    it('valide la demande et exige un starter', async () => {
      const ada = await player();
      await ada.put('/api/v1/notifications/settings').send({ battles: false }).expect(400);
      const newcomer = await signUp(app, 'Eve');
      const res = await newcomer.put('/api/v1/notifications/settings').send(ALL_ON).expect(409);
      expect(errorCode(res.body)).toBe(PlayerErrorCode.NotOnboarded);
    });
  });

  describe('série en danger, le samedi', () => {
    it('prévient une fois le joueur dont la série tient à la semaine en cours', async () => {
      const ada = await player();
      await runAt(ada, previousMonday);
      await runAt(ada, previousMonday + DAY_MS);
      await reminders.run(new Date(saturday));
      await reminders.run(new Date(saturday + 3600_000));
      const sent = await queued(ada, 'streak-reminder');
      expect(sent).toHaveLength(1);
      expect(sent[0]?.body).toContain('Encore 2 sorties');
    });

    it('ne prévient pas quand une semaine de repos protège la série', async () => {
      const ada = await player();
      // Huit sorties récentes, antidatées ensuite : deux par semaine pendant les
      // quatre semaines qui précèdent ce samedi (au-delà de la fenêtre d'envoi).
      for (let index = 0; index < 8; index += 1)
        await runAt(ada, Date.now() - (index + 2) * 3600_000);
      const runs = await prisma.activity.findMany({
        where: { ownerId: ada.user.id },
        orderBy: { startedAt: 'asc' },
        select: { id: true },
      });
      for (const [index, run] of runs.entries()) {
        const weeksBack = 3 - Math.floor(index / 2);
        const startedAt = new Date(previousMonday - weeksBack * 7 * DAY_MS + (index % 2) * DAY_MS);
        await prisma.activity.update({
          where: { id: run.id },
          data: { startedAt, endedAt: new Date(startedAt.getTime() + 1800_000) },
        });
      }
      await reminders.run(new Date(saturday));
      expect(await queued(ada, 'streak-reminder')).toHaveLength(0);
      // Le profil montre la semaine de repos en réserve.
      const profile = playerSchema.parse((await ada.get('/api/v1/player').expect(200)).body);
      expect(profile.restWeeks).toBe(1);
      // Huit sorties passent par l'API : plus long que le délai par défaut.
    }, 60_000);

    it('ne prévient pas un joueur qui a coupé les rappels', async () => {
      const ada = await player();
      await ada
        .put('/api/v1/notifications/settings')
        .send({ ...ALL_ON, reminders: false })
        .expect(200);
      await runAt(ada, previousMonday);
      await runAt(ada, previousMonday + DAY_MS);
      await reminders.run(new Date(saturday));
      expect(await queued(ada, 'streak-reminder')).toHaveLength(0);
    });

    it('ne prévient pas la nuit', async () => {
      const ada = await player();
      await runAt(ada, previousMonday);
      await runAt(ada, previousMonday + DAY_MS);
      await reminders.run(new Date(saturday - 10 * 3600_000 + 3 * 3600_000));
      expect(await queued(ada, 'streak-reminder')).toHaveLength(0);
    });
  });

  describe('créature reposée', () => {
    // Un jour qui n'est pas un samedi, 10 h UTC ; dernière sortie 3 jours UTC avant.
    const day = new Date(today).getUTCDay() === 6 ? today + DAY_MS : today;
    const now = day + 10 * 3600_000;

    it('prévient quand le bonus de repos est au maximum, une fois par période de repos', async () => {
      const ada = await player();
      await runAt(ada, day - 3 * DAY_MS + 9 * 3600_000);
      await reminders.run(new Date(now));
      await reminders.run(new Date(now + 3600_000));
      const sent = await queued(ada, 'rest-reminder');
      expect(sent).toHaveLength(1);
      expect(sent[0]?.body).toContain('+30 %');
    });

    it('ne prévient pas après un seul jour de repos', async () => {
      const ada = await player();
      await runAt(ada, day - 2 * DAY_MS + 9 * 3600_000);
      await reminders.run(new Date(now));
      expect(await queued(ada, 'rest-reminder')).toHaveLength(0);
    });
  });
});
