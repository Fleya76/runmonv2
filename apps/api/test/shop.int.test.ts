import { randomUUID } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import {
  buyEssencesResponseSchema,
  PlayerErrorCode,
  playerSchema,
  shopSchema,
  ShopErrorCode,
} from '@runmon/contracts';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/common/database/prisma.service.js';
import { errorCode, signUp } from './helpers.js';
import { createTestApp } from './test-app.js';

describe('Boutique de Foulées', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await app.close();
  });

  async function player(foulees: number) {
    const client = await signUp(app);
    await client.post('/api/v1/player/starter').send({ speciesId: 'flamorce' }).expect(201);
    await prisma.player.update({ where: { userId: client.user.id }, data: { foulees } });
    return client;
  }

  it('affiche le prix et le solde', async () => {
    const ada = await player(250);
    const shop = shopSchema.parse((await ada.get('/api/v1/shop').expect(200)).body);
    expect(shop).toEqual({ essencePrice: 10, foulees: 250 });
  });

  it('échange des Foulées contre des Essences, une seule fois par achat', async () => {
    const ada = await player(500);
    const purchase = { clientId: randomUUID(), type: 'fire', amount: 40 };
    const first = buyEssencesResponseSchema.parse(
      (await ada.post('/api/v1/shop/essences').send(purchase).expect(200)).body,
    );
    expect(first).toEqual({ foulees: 100, essences: { fire: 40 }, cost: 400 });

    // Même achat renvoyé (réseau coupé) : pas de second débit.
    const again = buyEssencesResponseSchema.parse(
      (await ada.post('/api/v1/shop/essences').send(purchase).expect(200)).body,
    );
    expect(again).toEqual(first);
    const profile = playerSchema.parse((await ada.get('/api/v1/player').expect(200)).body);
    expect(profile.foulees).toBe(100);
    expect(profile.essences).toEqual({ fire: 40 });
  });

  it('refuse un achat au-delà du solde, sans rien débiter', async () => {
    const ada = await player(30);
    const res = await ada
      .post('/api/v1/shop/essences')
      .send({ clientId: randomUUID(), type: 'plant', amount: 4 })
      .expect(409);
    expect(errorCode(res.body)).toBe(ShopErrorCode.NotEnoughFoulees);
    const profile = playerSchema.parse((await ada.get('/api/v1/player').expect(200)).body);
    expect(profile.foulees).toBe(30);
    expect(profile.essences).toEqual({});
  });

  it('valide la demande et exige un starter', async () => {
    const ada = await player(1_000);
    await ada
      .post('/api/v1/shop/essences')
      .send({ clientId: randomUUID(), type: 'fire', amount: 0 })
      .expect(400);
    const newcomer = await signUp(app, 'Eve');
    const res = await newcomer
      .post('/api/v1/shop/essences')
      .send({ clientId: randomUUID(), type: 'fire', amount: 1 })
      .expect(409);
    expect(errorCode(res.body)).toBe(PlayerErrorCode.NotOnboarded);
  });

  it('exige une session', async () => {
    await request(app.getHttpServer()).get('/api/v1/shop').expect(401);
  });
});
