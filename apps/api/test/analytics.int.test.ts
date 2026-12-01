import type { NestExpressApplication } from '@nestjs/platform-express';
import { PlayerErrorCode, playerSchema } from '@runmon/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/common/database/prisma.service.js';
import { errorCode, signUp } from './helpers.js';
import { createTestApp } from './test-app.js';

describe('Mesure de rétention (ADR 0031)', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await app.close();
  });

  async function player() {
    const client = await signUp(app);
    await client.post('/api/v1/player/starter').send({ speciesId: 'aquajet' }).expect(201);
    return client;
  }

  const activeDays = (playerId: string) => prisma.playerActiveDay.count({ where: { playerId } });

  it('ne note rien tant que la question n’a pas reçu de réponse', async () => {
    const ada = await player();
    const profile = playerSchema.parse((await ada.get('/api/v1/player').expect(200)).body);
    expect(profile.analyticsConsent).toBeNull();
    expect(await activeDays(ada.user.id)).toBe(0);
  });

  it('note le jour d’ouverture une fois l’accord donné, une seule fois par jour', async () => {
    const ada = await player();
    const accepted = playerSchema.parse(
      (await ada.put('/api/v1/player/analytics').send({ enabled: true }).expect(200)).body,
    );
    expect(accepted.analyticsConsent).toBe(true);
    await ada.get('/api/v1/player').expect(200);
    await ada.get('/api/v1/player').expect(200);
    expect(await activeDays(ada.user.id)).toBe(1);
  });

  it('efface les jours notés quand l’accord est retiré, et n’en note plus', async () => {
    const ada = await player();
    await ada.put('/api/v1/player/analytics').send({ enabled: true }).expect(200);
    const refused = playerSchema.parse(
      (await ada.put('/api/v1/player/analytics').send({ enabled: false }).expect(200)).body,
    );
    expect(refused.analyticsConsent).toBe(false);
    await ada.get('/api/v1/player').expect(200);
    expect(await activeDays(ada.user.id)).toBe(0);
  });

  it('exige un starter et une demande valide', async () => {
    const newcomer = await signUp(app, 'Eve');
    const res = await newcomer.put('/api/v1/player/analytics').send({ enabled: true }).expect(409);
    expect(errorCode(res.body)).toBe(PlayerErrorCode.NotOnboarded);
    const ada = await player();
    await ada.put('/api/v1/player/analytics').send({ enabled: 'oui' }).expect(400);
  });
});
