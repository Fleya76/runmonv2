import { randomUUID } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import {
  activityResultSchema,
  territoryCellsResponseSchema,
  type TrackPointDto,
} from '@runmon/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { signUp } from './helpers.js';
import { createTestApp } from './test-app.js';

const DAY_MS = 24 * 3600 * 1000;
const STEP_S = 5;
const LAT = 46;
// Longitudes propres à ce fichier : la base est partagée avec les autres tests de territoires.
const INSIDE_LON = 20.1;
const OUTSIDE_LON = 20.5;
const PILOT_AREA = `${LAT - 0.1},20,${LAT + 0.1},20.2`;

/** Aller-retour de 1,2 km vers le nord à 10 km/h, hier à 9 h UTC. */
function route(lon: number): TrackPointDto[] {
  const start = Math.floor(Date.now() / DAY_MS) * DAY_MS - DAY_MS + 9 * 3600 * 1000;
  const stepM = (10 / 3.6) * STEP_S;
  const half = Math.round(600 / stepM);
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

function box(lon: number) {
  return `minLat=${LAT - 0.01}&maxLat=${LAT + 0.02}&minLon=${lon - 0.01}&maxLon=${lon + 0.01}`;
}

describe('Territoires limités à la zone pilote', () => {
  let app: NestExpressApplication;

  beforeAll(async () => {
    app = await createTestApp({ TERRITORY_PILOT_AREA: PILOT_AREA });
  });

  afterAll(async () => {
    await app.close();
  });

  async function runner(name: string) {
    const client = await signUp(app, name);
    await client.post('/api/v1/player/starter').send({ speciesId: 'aquajet' }).expect(201);
    return client;
  }

  async function run(client: Awaited<ReturnType<typeof signUp>>, lon: number) {
    const res = await client
      .post('/api/v1/activities')
      .send({ clientId: randomUUID(), kind: 'run', points: route(lon) })
      .expect(200);
    return activityResultSchema.parse(res.body);
  }

  async function map(client: Awaited<ReturnType<typeof signUp>>, lon: number) {
    return territoryCellsResponseSchema.parse(
      (await client.get(`/api/v1/territory/cells?${box(lon)}`).expect(200)).body,
    );
  }

  it('capture les cellules dans la zone pilote', async () => {
    const ada = await runner('Ada');
    const result = await run(ada, INSIDE_LON);
    expect(result.territory.capturedCells).toBeGreaterThan(2);

    const seen = await map(ada, INSIDE_LON);
    expect(seen.outsidePilotArea).toBe(false);
    expect(seen.items).toHaveLength(result.territory.capturedCells);
  });

  it('compte la sortie hors de la zone pilote, sans prendre de cellule', async () => {
    const eve = await runner('Eve');
    const result = await run(eve, OUTSIDE_LON);
    expect(result.territory).toMatchObject({ capturedCells: 0, takenCells: 0, sieges: [] });

    const seen = await map(eve, OUTSIDE_LON);
    expect(seen).toMatchObject({ items: [], outsidePilotArea: true });
  });
});
