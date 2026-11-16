import type { NestExpressApplication } from '@nestjs/platform-express';
import {
  creatureListResponseSchema,
  creatureSchema,
  leagueProfileSchema,
  playerSchema,
  seasonSchema,
} from '@runmon/contracts';
import { findSpecies, seasonIndex } from '@runmon/game-core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/common/database/prisma.service.js';
import { errorCode, signUp } from './helpers.js';
import { createTestApp } from './test-app.js';

type Client = Awaited<ReturnType<typeof signUp>>;

describe('Saisons : remise à plat du classement, récompense et légendaire', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await app.close();
  });

  async function player(name: string) {
    const client = await signUp(app, name);
    await client.post('/api/v1/player/starter').send({ speciesId: 'aquajet' }).expect(201);
    return client;
  }

  async function seasonOf(client: Client) {
    return seasonSchema.parse((await client.get('/api/v1/season').expect(200)).body);
  }

  async function fouleesOf(client: Client) {
    return playerSchema.parse((await client.get('/api/v1/player').expect(200)).body).foulees;
  }

  it('décrit la saison en cours et son légendaire', async () => {
    const ada = await player('Ada');
    const season = await seasonOf(ada);
    expect(season.index).toBe(seasonIndex(Date.now()));
    expect(Date.parse(season.startsAt)).toBeLessThanOrEqual(Date.now());
    expect(Date.parse(season.endsAt)).toBeGreaterThan(Date.now());
    expect(findSpecies(season.legendary.speciesId)?.rarity).toBe('legendary');
    expect(season.legendary).toMatchObject({ points: 0, target: 150, done: false, claimed: false });
    expect(season.lastSeason).toBeNull();

    const none = await ada.post('/api/v1/season/reward/claim');
    expect(none.status).toBe(409);
    expect(errorCode(none.body)).toBe('SEASON_NO_REWARD');
  });

  it('remet le classement à plat en début de saison et récompense la saison passée', async () => {
    const ada = await player('Ada');
    const current = seasonIndex(Date.now());
    // Profil d'une saison terminée : classement Maître, posé pour le test.
    await prisma.leagueProfile.create({
      data: { playerId: ada.user.id, season: current - 1, rating: 1_600, wins: 12, losses: 3 },
    });

    const league = leagueProfileSchema.parse((await ada.get('/api/v1/league').expect(200)).body);
    expect(league).toMatchObject({ rating: 1_300, division: 'gold', wins: 0, losses: 0 });
    // Une seconde lecture ne remet pas à plat une seconde fois.
    expect(
      leagueProfileSchema.parse((await ada.get('/api/v1/league').expect(200)).body).rating,
    ).toBe(1_300);

    const season = await seasonOf(ada);
    expect(season.lastSeason).toEqual({
      index: current - 1,
      rating: 1_600,
      division: 'master',
      foulees: 1_200,
      claimed: false,
    });

    const before = await fouleesOf(ada);
    const claimed = seasonSchema.parse(
      (await ada.post('/api/v1/season/reward/claim').expect(200)).body,
    );
    expect(claimed.lastSeason?.claimed).toBe(true);
    expect(await fouleesOf(ada)).toBe(before + 1_200);
    await ada.post('/api/v1/season/reward/claim').expect(200);
    expect(await fouleesOf(ada)).toBe(before + 1_200);
    expect((await seasonOf(ada)).lastSeason?.claimed).toBe(true);
  });

  it('donne le légendaire de la saison une fois la quête terminée, une seule fois', async () => {
    const ada = await player('Ada');
    const eve = await player('Eve');
    const early = await ada.post('/api/v1/season/legendary/claim');
    expect(early.status).toBe(409);
    expect(errorCode(early.body)).toBe('SEASON_LEGENDARY_NOT_READY');

    // 75 duels classés gagnés dans la saison, posés pour le test : 150 points, sans courir.
    const now = new Date();
    await prisma.duel.createMany({
      data: Array.from({ length: 75 }, () => ({
        attackerId: ada.user.id,
        defenderId: eve.user.id,
        ranked: true,
        result: 'won' as const,
        attackerRating: 1_000,
        defenderRating: 1_000,
        resolvedAt: now,
      })),
    });
    // Les duels hors classement, illimités, ne comptent pas.
    await prisma.duel.createMany({
      data: Array.from({ length: 20 }, () => ({
        attackerId: ada.user.id,
        defenderId: eve.user.id,
        ranked: false,
        result: 'won' as const,
        attackerRating: 1_000,
        defenderRating: 1_000,
        resolvedAt: now,
      })),
    });
    const ready = await seasonOf(ada);
    expect(ready.legendary).toMatchObject({ points: 150, done: true, claimed: false });

    const legendary = creatureSchema.parse(
      (await ada.post('/api/v1/season/legendary/claim').expect(200)).body,
    );
    expect(legendary).toMatchObject({
      speciesId: ready.legendary.speciesId,
      location: 'team',
      isActive: false,
    });
    const creatures = creatureListResponseSchema.parse(
      (await ada.get('/api/v1/creatures').expect(200)).body,
    );
    expect(creatures.items.map((creature) => creature.id)).toContain(legendary.id);
    expect((await seasonOf(ada)).legendary.claimed).toBe(true);

    const again = await ada.post('/api/v1/season/legendary/claim');
    expect(again.status).toBe(409);
    expect(errorCode(again.body)).toBe('SEASON_LEGENDARY_ALREADY_CLAIMED');
  });
});
