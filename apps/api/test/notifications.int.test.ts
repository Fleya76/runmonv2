import { randomUUID } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import {
  activityResultSchema,
  battleSchema,
  creatureSchema,
  crewSchema,
  duelSchema,
  type TrackPointDto,
  zoneListResponseSchema,
} from '@runmon/contracts';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/common/database/prisma.service.js';
import type { InMemoryPushSender } from '../src/common/push/push-senders.js';
import { PushDispatcher } from '../src/modules/notifications/index.js';
import { signUp } from './helpers.js';
import { createTestApp, sentPushes } from './test-app.js';

type Client = Awaited<ReturnType<typeof signUp>>;

const DAY_MS = 24 * 3600 * 1000;

/**
 * Midi à Paris aujourd'hui : en dehors des heures calmes (ADR 0035), pour que les
 * envois ne dépendent pas de l'heure à laquelle les tests tournent.
 */
function daytime(): Date {
  const noon = new Date();
  noon.setUTCHours(11, 0, 0, 0);
  return noon;
}

function token(): string {
  return `ExponentPushToken[${randomUUID()}]`;
}

/** Aller-retour de 1,2 km vers le nord à 10 km/h, hier à 9 h UTC (+ `minutes`). */
function route(lon: number, minutes = 0): TrackPointDto[] {
  const stepM = (10 / 3.6) * 5;
  const half = Math.round(600 / stepM);
  const start = Math.floor(Date.now() / DAY_MS) * DAY_MS - DAY_MS + 9 * 3600_000 + minutes * 60_000;
  return Array.from({ length: half * 2 + 1 }, (_, i) => {
    const along = i <= half ? i : 2 * half - i;
    return { lat: 47 + (along * stepM) / 111_195, lon, t: start + i * 5000, alt: 100, accuracy: 5 };
  });
}

describe('Notifications push', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let dispatcher: PushDispatcher;
  let pushes: InMemoryPushSender;
  let nextRating = 500_000;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    dispatcher = app.get(PushDispatcher);
    pushes = sentPushes(app);
  });

  beforeEach(async () => {
    // Chaque test part d'une file vide.
    await dispatcher.dispatch(daytime());
  });

  afterAll(async () => {
    await app.close();
  });

  async function player(name: string, speciesId = 'aquajet') {
    const client = await signUp(app, name);
    const res = await client.post('/api/v1/player/starter').send({ speciesId }).expect(201);
    return { client, starter: creatureSchema.parse(res.body) };
  }

  async function withDevice(client: Client): Promise<string> {
    const device = token();
    await client
      .put('/api/v1/notifications/devices')
      .send({ token: device, platform: 'android' })
      .expect(204);
    return device;
  }

  /** Deux joueurs isolés du reste de la ligue par leur classement. */
  async function rivals() {
    const ada = await player('Ada');
    const eve = await player('Eve', 'flamorce');
    nextRating += 5_000;
    for (const id of [ada.client.user.id, eve.client.user.id]) {
      await prisma.leagueProfile.upsert({
        where: { playerId: id },
        create: { playerId: id, rating: nextRating },
        update: { rating: nextRating },
      });
    }
    return { ada: ada.client, eve: eve.client };
  }

  async function duel(attacker: Client, body: object = {}) {
    const started = duelSchema.parse(
      (await attacker.post('/api/v1/league/duels').send(body).expect(200)).body,
    );
    const done = battleSchema.parse(
      (
        await attacker
          .post(`/api/v1/battles/${started.battleId}/turns`)
          .send({ step: 0, action: { kind: 'auto' } })
          .expect(200)
      ).body,
    );
    return { duel: started, won: done.result === 'won' };
  }

  describe('appareils', () => {
    it('valide le jeton et exige une session', async () => {
      const { client } = await player('Ada');
      await client
        .put('/api/v1/notifications/devices')
        .send({ token: 'pas-un-jeton', platform: 'android' })
        .expect(400);
      await client
        .put('/api/v1/notifications/devices')
        .send({ token: token(), platform: 'windows' })
        .expect(400);
      const anonymous = await request(app.getHttpServer())
        .put('/api/v1/notifications/devices')
        .send({ token: token(), platform: 'ios' });
      expect(anonymous.status).toBe(401);
    });

    it('confie un appareil à son dernier compte, et ne retire que ses propres jetons', async () => {
      const { client: ada } = await player('Ada');
      const { client: eve } = await player('Eve');
      const device = await withDevice(ada);
      // Même téléphone, autre compte : l'appareil passe à Eve.
      await eve
        .put('/api/v1/notifications/devices')
        .send({ token: device, platform: 'ios' })
        .expect(204);
      expect(await prisma.pushDevice.findUnique({ where: { token: device } })).toMatchObject({
        playerId: eve.user.id,
        platform: 'ios',
      });
      // Ada ne peut plus le retirer ; Eve, si. Les deux appels répondent 204.
      await ada.delete(`/api/v1/notifications/devices/${encodeURIComponent(device)}`).expect(204);
      expect(await prisma.pushDevice.count({ where: { token: device } })).toBe(1);
      await eve.delete(`/api/v1/notifications/devices/${encodeURIComponent(device)}`).expect(204);
      expect(await prisma.pushDevice.count({ where: { token: device } })).toBe(0);
    });
  });

  describe('ligue', () => {
    it('prévient le défenseur d’un duel classé, puis se tait pendant 3 h', async () => {
      const { ada, eve } = await rivals();
      const device = await withDevice(eve);
      const first = await duel(ada);
      expect(await dispatcher.dispatch(daytime())).toMatchObject({ sent: 1 });
      const [message] = pushes.to(device);
      expect(message).toMatchObject({
        title: first.won ? 'Votre défense est tombée' : 'Votre défense a tenu',
        // Défense tombée : la revanche se lance depuis la ligue.
        data: {
          kind: 'duel-defense',
          url: first.won ? '/league' : `/battle/${first.duel.battleId}`,
        },
      });
      expect(message?.body).toContain('Ada');

      await duel(ada);
      await dispatcher.dispatch(daytime());
      expect(pushes.to(device)).toHaveLength(1);
    });

    it('ne notifie pas un joueur sans appareil', async () => {
      const { ada, eve } = await rivals();
      await duel(ada);
      expect(await prisma.pushNotification.count({ where: { playerId: eve.user.id } })).toBe(0);
    });

    it('prévient d’un défi amical, sans délai d’attente', async () => {
      const { ada, eve } = await rivals();
      const crew = crewSchema.parse(
        (
          await ada
            .post('/api/v1/crews')
            .send({ name: `Push ${nextRating}`, tag: 'PS' })
            .expect(201)
        ).body,
      );
      await eve.post(`/api/v1/crews/${crew.id}/join`).expect(200);
      const device = await withDevice(eve);
      await duel(ada, { opponentId: eve.user.id });
      await duel(ada, { opponentId: eve.user.id });
      await dispatcher.dispatch(daytime());
      const received = pushes.to(device);
      expect(received).toHaveLength(2);
      expect(received[0]).toMatchObject({
        title: 'Ada vous a défié',
        data: { kind: 'friendly-challenge' },
      });
    });
  });

  describe('carte', () => {
    it('prévient le joueur dont un rival a pris des cellules en courant', async () => {
      const lon = 7.5;
      const { client: ada } = await player('Ada');
      const { client: eve } = await player('Eve');
      await ada
        .post('/api/v1/activities')
        .send({ clientId: randomUUID(), kind: 'run', points: route(lon) })
        .expect(200);
      const [zone] = zoneListResponseSchema.parse(
        (await ada.get('/api/v1/zones').expect(200)).body,
      ).items;
      // Zone sans défenseur ni bouclier : la course d'Eve la prend sans combat.
      await ada
        .put(`/api/v1/zones/${zone?.id}/defense`)
        .send({ defenderCreatureId: null, aiProfile: 'counter' })
        .expect(200);
      await prisma.zone.updateMany({
        where: { ownerId: ada.user.id },
        data: { shieldUntil: null },
      });
      const device = await withDevice(ada);

      const raid = activityResultSchema.parse(
        (
          await eve
            .post('/api/v1/activities')
            .send({ clientId: randomUUID(), kind: 'run', points: route(lon, 120) })
            .expect(200)
        ).body,
      );
      expect(raid.territory.takenCells).toBeGreaterThan(0);
      await dispatcher.dispatch(daytime());
      const received = pushes.to(device);
      expect(received).toHaveLength(1);
      expect(received[0]).toMatchObject({
        title: 'Territoire perdu',
        data: { kind: 'territory-lost', url: '/zones' },
      });
      expect(received[0]?.body).toContain(`${raid.territory.takenCells} cellules`);
    });
  });

  describe('envoi', () => {
    it('garde les alertes de conflit la nuit et les résume au matin (ADR 0035)', async () => {
      const { client } = await player('Ada');
      const device = await withDevice(client);
      const alert = (kind: string, title: string) =>
        prisma.pushNotification.create({
          data: {
            playerId: client.user.id,
            kind,
            dedupeKey: `test:${randomUUID()}`,
            title,
            body: 'Détail.',
            url: '/zones',
          },
        });
      await alert('territory-lost', 'Territoire perdu');
      await alert('garrison-hit', 'Votre zone est attaquée');
      await alert('duel-defense', 'Votre défense est tombée');
      const mine = () => prisma.pushNotification.findMany({ where: { playerId: client.user.id } });

      // 23 h à Paris : rien ne part, tout reste en file.
      const night = new Date(daytime().getTime() + 11 * 3600_000);
      await dispatcher.dispatch(night);
      expect((await mine()).every((n) => n.status === 'pending')).toBe(true);
      expect(pushes.sent.some((message) => message.to === device)).toBe(false);

      // Le lendemain matin, un seul message pour les trois alertes.
      await dispatcher.dispatch(new Date(daytime().getTime() + DAY_MS - 2 * 3600_000));
      const received = pushes.sent.filter((message) => message.to === device);
      expect(received).toHaveLength(1);
      expect(received[0]).toMatchObject({
        title: 'Pendant votre absence',
        body: '1 défense en ligue, 1 zone attaquée, 1 zone perdue.',
      });
      expect((await mine()).every((n) => n.status === 'sent')).toBe(true);
    });

    it('garde aussi le boss vaincu pour le matin, mais pas un import lancé par le joueur', async () => {
      const { client } = await player('Ada');
      const device = await withDevice(client);
      for (const [kind, title] of [
        ['crew-raid-done', 'Boss vaincu !'],
        ['strava-import', 'Sortie Strava importée'],
      ] as const) {
        await prisma.pushNotification.create({
          data: {
            playerId: client.user.id,
            kind,
            dedupeKey: `test:${randomUUID()}`,
            title,
            body: 'Détail.',
          },
        });
      }
      const received = () => pushes.sent.filter((message) => message.to === device);

      await dispatcher.dispatch(new Date(daytime().getTime() + 11 * 3600_000));
      expect(received().map((message) => message.title)).toEqual(['Sortie Strava importée']);

      // Au matin, le boss part seul, tel quel : ce n'est pas une alerte à résumer.
      await dispatcher.dispatch(new Date(daytime().getTime() + DAY_MS - 2 * 3600_000));
      expect(received().map((message) => message.title)).toEqual([
        'Sortie Strava importée',
        'Boss vaincu !',
      ]);
    });

    it('au-delà de 3 alertes de conflit en 24 h, les suivantes attendent', async () => {
      const { client } = await player('Ada');
      const device = await withDevice(client);
      const sentAt = daytime();
      await prisma.pushNotification.createMany({
        data: [1, 2, 3].map((index) => ({
          playerId: client.user.id,
          kind: 'duel-defense',
          dedupeKey: `test:${randomUUID()}:${index}`,
          title: 'Votre défense a tenu',
          body: 'Détail.',
          status: 'sent' as const,
          sentAt,
        })),
      });
      await prisma.pushNotification.create({
        data: {
          playerId: client.user.id,
          kind: 'garrison-hit',
          dedupeKey: `test:${randomUUID()}`,
          title: 'Votre zone est attaquée',
          body: 'Détail.',
        },
      });
      await dispatcher.dispatch(new Date(sentAt.getTime() + 3600_000));
      expect(pushes.sent.some((message) => message.to === device)).toBe(false);
      const waiting = await prisma.pushNotification.findFirstOrThrow({
        where: { playerId: client.user.id, kind: 'garrison-hit' },
      });
      // Remise en file sans compter de tentative.
      expect(waiting).toMatchObject({ status: 'pending', attempts: 0 });
    });

    it('réessaie quand le service est injoignable, et oublie les appareils désinstallés', async () => {
      const { ada, eve } = await rivals();
      const kept = await withDevice(eve);
      const uninstalled = token();
      await eve
        .put('/api/v1/notifications/devices')
        .send({ token: uninstalled, platform: 'ios' })
        .expect(204);
      pushes.gone.add(uninstalled);
      await duel(ada);

      pushes.failNext = true;
      expect(await dispatcher.dispatch(daytime())).toMatchObject({ sent: 0, retried: 1 });
      const pending = await prisma.pushNotification.findFirstOrThrow({
        where: { playerId: eve.user.id },
      });
      expect(pending).toMatchObject({ status: 'pending', attempts: 1 });

      expect(await dispatcher.dispatch(daytime())).toMatchObject({ sent: 1 });
      expect(pushes.to(kept)).toHaveLength(1);
      expect(await prisma.pushDevice.count({ where: { token: uninstalled } })).toBe(0);
      expect(
        await prisma.pushNotification.findUniqueOrThrow({ where: { id: pending.id } }),
      ).toMatchObject({ status: 'sent', attempts: 2 });
    });

    it('marque sans suite une notification dont le joueur a retiré ses appareils', async () => {
      const { ada, eve } = await rivals();
      const device = await withDevice(eve);
      await duel(ada);
      await eve.delete(`/api/v1/notifications/devices/${encodeURIComponent(device)}`).expect(204);
      expect(await dispatcher.dispatch(daytime())).toMatchObject({ skipped: 1 });
      expect(pushes.to(device)).toHaveLength(0);
    });
  });
});
