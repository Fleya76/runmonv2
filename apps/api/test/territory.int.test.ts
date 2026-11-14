import { randomUUID } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import {
  activityResultSchema,
  battleSchema,
  creatureSchema,
  siegeListResponseSchema,
  siegeSchema,
  territoryCellsResponseSchema,
  type TrackPointDto,
  zoneListResponseSchema,
  zoneSchema,
} from '@runmon/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/common/database/prisma.service.js';
import { errorCode, signUp } from './helpers.js';
import { createTestApp } from './test-app.js';

type Client = Awaited<ReturnType<typeof signUp>>;

const DAY_MS = 24 * 3600 * 1000;
const STEP_S = 5;
const LAT = 46;

/** Un parcours aller-retour de `km` vers le nord à 10 km/h, sur la longitude `lon`. */
function route(lon: number, start: number, km = 1.2): TrackPointDto[] {
  const stepM = (10 / 3.6) * STEP_S;
  const half = Math.round((km * 500) / stepM);
  return Array.from({ length: half * 2 + 1 }, (_, i) => {
    const along = i <= half ? i : 2 * half - i;
    return {
      lat: LAT + (along * stepM) / 111_195,
      lon,
      t: start + i * STEP_S * 1000,
      alt: 100,
      accuracy: 5,
    };
  });
}

/** 9 h UTC, `daysAgo` jours avant aujourd'hui, plus `minutes`. */
function at(daysAgo: number, minutes = 0): number {
  const today = Math.floor(Date.now() / DAY_MS) * DAY_MS;
  return today - daysAgo * DAY_MS + 9 * 3600 * 1000 + minutes * 60_000;
}

/** Zone de carte autour d'un parcours. */
function box(lon: number) {
  return `minLat=${LAT - 0.01}&maxLat=${LAT + 0.02}&minLon=${lon - 0.01}&maxLon=${lon + 0.01}`;
}

describe('Territoires et sièges', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  // Une longitude par scénario : les tests ne se marchent pas dessus sur la carte.
  let nextLon = 3;
  const freshLon = () => (nextLon += 0.1);

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await app.close();
  });

  async function player(name: string, speciesId = 'aquajet') {
    const client = await signUp(app, name);
    const res = await client.post('/api/v1/player/starter').send({ speciesId }).expect(201);
    return { client, starter: creatureSchema.parse(res.body) };
  }

  async function run(client: Client, points: TrackPointDto[]) {
    const res = await client
      .post('/api/v1/activities')
      .send({ clientId: randomUUID(), kind: 'run', points })
      .expect(200);
    return activityResultSchema.parse(res.body);
  }

  async function zonesOf(client: Client) {
    return zoneListResponseSchema.parse((await client.get('/api/v1/zones').expect(200)).body).items;
  }

  /** Lève les boucliers d'un joueur, pour pouvoir l'assiéger tout de suite. */
  async function dropShields(ownerId: string) {
    await prisma.zone.updateMany({ where: { ownerId }, data: { shieldUntil: null } });
  }

  it('capture les cellules traversées et forme une zone défendue et protégée', async () => {
    const lon = freshLon();
    const { client: ada, starter } = await player('Ada');
    const first = await run(ada, route(lon, at(2)));
    expect(first.territory.capturedCells).toBeGreaterThan(2);
    expect(first.territory.sieges).toEqual([]);

    const zones = await zonesOf(ada);
    expect(zones).toHaveLength(1);
    expect(zones[0]).toMatchObject({
      cellCount: first.territory.capturedCells,
      defenderCreatureId: starter.id,
      aiProfile: 'aggressive',
    });
    expect(Date.parse(zones[0]?.shieldUntil ?? '')).toBeGreaterThan(Date.now() + 23 * 3600_000);

    const again = await run(ada, route(lon, at(1)));
    expect(again.territory).toMatchObject({
      capturedCells: 0,
      refreshedCells: first.territory.capturedCells,
    });

    const map = territoryCellsResponseSchema.parse(
      (await ada.get(`/api/v1/territory/cells?${box(lon)}`).expect(200)).body,
    );
    expect(map.items).toHaveLength(first.territory.capturedCells);
    expect(map.items.every((cell) => cell.owner === 'mine' && cell.shielded)).toBe(true);
    expect(map.items[0]?.boundary).toHaveLength(6);
  });

  it('ne révèle pas le propriétaire des cellules adverses', async () => {
    const lon = freshLon();
    const { client: ada } = await player('Ada');
    const { client: eve } = await player('Eve');
    await run(ada, route(lon, at(1)));
    const seen = territoryCellsResponseSchema.parse(
      (await eve.get(`/api/v1/territory/cells?${box(lon)}`).expect(200)).body,
    );
    expect(seen.items.length).toBeGreaterThan(0);
    expect(seen.items.every((cell) => cell.owner === 'rival')).toBe(true);
    expect(JSON.stringify(seen)).not.toContain('Ada');
  });

  it('protège une zone neuve, puis déclenche un siège sur une zone défendue', async () => {
    const lon = freshLon();
    const { client: ada, starter } = await player('Ada');
    const { client: eve } = await player('Eve');
    await run(ada, route(lon, at(2)));

    // Zone neuve : 24 h de bouclier, aucun siège.
    const blocked = await run(eve, route(lon, at(1)));
    expect(blocked.territory).toMatchObject({ capturedCells: 0, takenCells: 0, sieges: [] });

    await dropShields(ada.user.id);
    const attack = await run(eve, route(lon, at(1, 120)));
    expect(attack.territory.sieges).toHaveLength(1);
    const siege = attack.territory.sieges[0];
    expect(siege).toMatchObject({ role: 'attacker', status: 'pending', battleId: null });

    // Un seul siège par zone et par attaquant sur 24 h.
    const again = await run(eve, route(lon, at(1, 240)));
    expect(again.territory.sieges).toEqual([]);

    const defended = siegeListResponseSchema.parse(
      (await ada.get('/api/v1/sieges').expect(200)).body,
    );
    expect(defended.items).toEqual([
      expect.objectContaining({ id: siege?.id, role: 'defender', status: 'pending' }),
    ]);

    // L'attaquant joue le siège contre le défenseur d'Ada, en « Auto ».
    const engaged = siegeSchema.parse(
      (await eve.post(`/api/v1/sieges/${siege?.id}/battle`).expect(200)).body,
    );
    expect(engaged.battleId).not.toBeNull();
    const battle = battleSchema.parse(
      (await eve.get(`/api/v1/battles/${engaged.battleId}`).expect(200)).body,
    );
    expect(battle).toMatchObject({ mode: 'siege', siegeId: siege?.id, captureChance: 0 });
    expect(battle.sides.b.fighters[0]?.creatureId).toBe(starter.id);
    // Le défenseur ne voit pas un combat en cours.
    expect((await ada.get(`/api/v1/battles/${battle.id}`)).status).toBe(404);
    const capture = await eve
      .post(`/api/v1/battles/${battle.id}/turns`)
      .send({ step: 0, action: { kind: 'capture' } });
    expect(errorCode(capture.body)).toBe('BATTLE_CAPTURE_NOT_ALLOWED');

    const done = battleSchema.parse(
      (
        await eve
          .post(`/api/v1/battles/${battle.id}/turns`)
          .send({ step: 0, action: { kind: 'auto' } })
          .expect(200)
      ).body,
    );
    expect(['won', 'lost']).toContain(done.result);

    // Rapport de défense : Ada revoit le combat terminé, de son côté (ADR 0013).
    const seenByAda = battleSchema.parse(
      (await ada.get(`/api/v1/battles/${battle.id}`).expect(200)).body,
    );
    expect(seenByAda.perspective).toBe('defender');
    expect(seenByAda.sides.a.fighters[0]?.creatureId).toBe(starter.id);
    expect(seenByAda.result).toBe(done.result === 'won' ? 'lost' : 'won');
    expect(seenByAda.events).toHaveLength(done.events.length);
    expect(seenByAda.expecting).toBeNull();
    const defenderTurn = await ada
      .post(`/api/v1/battles/${battle.id}/turns`)
      .send({ step: 1, action: { kind: 'auto' } });
    expect(defenderTurn.status).toBe(404);

    const after = siegeListResponseSchema
      .parse((await eve.get('/api/v1/sieges').expect(200)).body)
      .items.find((item) => item.id === siege?.id);
    expect(after?.status).toBe(done.result);
    const adaZones = await zonesOf(ada);
    const evesCells = await prisma.cell.count({ where: { ownerId: eve.user.id } });
    if (done.result === 'won') {
      // Le parcours d'Eve couvre toute la zone : Ada perd tout.
      expect(evesCells).toBe(siege?.cellCount);
      expect(adaZones).toEqual([]);
    } else {
      expect(evesCells).toBe(0);
      expect(Date.parse(adaZones[0]?.shieldUntil ?? '')).toBeGreaterThan(Date.now() + 5 * 3600_000);
    }

    // Rejouer le siège renvoie le même siège réglé.
    const replay = siegeSchema.parse(
      (await eve.post(`/api/v1/sieges/${siege?.id}/battle`).expect(200)).body,
    );
    expect(replay.status).toBe(done.result);
  });

  it('prend sans combat les cellules d’une zone non défendue', async () => {
    const lon = freshLon();
    const { client: ada } = await player('Ada');
    const { client: eve } = await player('Eve');
    const mine = await run(ada, route(lon, at(2)));
    const [zone] = await zonesOf(ada);
    zoneSchema.parse(
      (
        await ada
          .put(`/api/v1/zones/${zone?.id}/defense`)
          .send({ defenderCreatureId: null, aiProfile: 'counter' })
          .expect(200)
      ).body,
    );
    await dropShields(ada.user.id);

    const raid = await run(eve, route(lon, at(1)));
    expect(raid.territory).toMatchObject({
      takenCells: mine.territory.capturedCells,
      sieges: [],
    });
    expect(await zonesOf(ada)).toEqual([]);
    const eveZones = await zonesOf(eve);
    expect(eveZones[0]?.cellCount).toBe(mine.territory.capturedCells);
  });

  it('règle en combat rapide un siège non joué sous 24 h', async () => {
    const lon = freshLon();
    const { client: ada } = await player('Ada');
    const { client: eve } = await player('Eve');
    await run(ada, route(lon, at(2)));
    await dropShields(ada.user.id);
    const attack = await run(eve, route(lon, at(1)));
    const siegeId = attack.territory.sieges[0]?.id ?? '';
    await prisma.siege.update({
      where: { id: siegeId },
      data: {
        createdAt: new Date(Date.now() - 2 * DAY_MS),
        expiresAt: new Date(Date.now() - 1000),
      },
    });
    const settled = siegeListResponseSchema
      .parse((await eve.get('/api/v1/sieges').expect(200)).body)
      .items.find((item) => item.id === siegeId);
    expect(['won', 'lost']).toContain(settled?.status);
    expect(settled?.battleId).not.toBeNull();
  });

  it('rend neutres les cellules délaissées depuis 30 jours', async () => {
    const lon = freshLon();
    const { client: ada } = await player('Ada');
    const { client: eve } = await player('Eve');
    const mine = await run(ada, route(lon, at(2)));
    await prisma.cell.updateMany({
      where: { ownerId: ada.user.id },
      data: {
        capturedAt: new Date(Date.now() - 40 * DAY_MS),
        lastRunAt: new Date(Date.now() - 31 * DAY_MS),
      },
    });
    const map = territoryCellsResponseSchema.parse(
      (await eve.get(`/api/v1/territory/cells?${box(lon)}`).expect(200)).body,
    );
    expect(map.items).toEqual([]);
    const reclaimed = await run(eve, route(lon, at(1)));
    expect(reclaimed.territory.capturedCells).toBe(mine.territory.capturedCells);
  });

  it('refuse une zone de carte trop grande, et l’accès aux zones et sièges d’autrui', async () => {
    const lon = freshLon();
    const { client: ada } = await player('Ada');
    const { client: eve, starter: eveStarter } = await player('Eve');

    const wide = await ada.get('/api/v1/territory/cells?minLat=45&maxLat=46&minLon=2&maxLon=3');
    expect(wide.status).toBe(400);
    expect(errorCode(wide.body)).toBe('TERRITORY_AREA_TOO_LARGE');

    await run(ada, route(lon, at(2)));
    const [zone] = await zonesOf(ada);
    const foreign = await eve
      .put(`/api/v1/zones/${zone?.id}/defense`)
      .send({ defenderCreatureId: null, aiProfile: 'aggressive' });
    expect(foreign.status).toBe(404);
    expect(errorCode(foreign.body)).toBe('ZONE_NOT_FOUND');

    const borrowed = await ada
      .put(`/api/v1/zones/${zone?.id}/defense`)
      .send({ defenderCreatureId: eveStarter.id, aiProfile: 'aggressive' });
    expect(errorCode(borrowed.body)).toBe('CREATURE_NOT_FOUND');

    await dropShields(ada.user.id);
    const attack = await run(eve, route(lon, at(1)));
    const siegeId = attack.territory.sieges[0]?.id ?? '';
    const stolen = await ada.post(`/api/v1/sieges/${siegeId}/battle`);
    expect(stolen.status).toBe(404);
    expect(errorCode(stolen.body)).toBe('SIEGE_NOT_FOUND');
  });
});
