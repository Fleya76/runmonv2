import { randomUUID } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import {
  activityResultSchema,
  crewListResponseSchema,
  crewRaidSchema,
  crewInviteCodeSchema,
  crewSchema,
  crewSummarySchema,
  myCrewResponseSchema,
  playerSchema,
  territoryCellsResponseSchema,
  type TrackPointDto,
  zoneListResponseSchema,
} from '@runmon/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/common/database/prisma.service.js';
import { errorCode, signUp } from './helpers.js';
import { createTestApp } from './test-app.js';

type Client = Awaited<ReturnType<typeof signUp>>;

const DAY_MS = 24 * 3600 * 1000;

describe('Équipes : création, raid de la semaine et alliés sur la carte', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  // Une longitude par scénario : les tests ne se croisent ni sur la carte ni en sortie de groupe.
  let nextLon = 11;
  const freshLon = () => (nextLon += 0.1);
  const uniqueName = (base: string) => `${base} ${randomUUID().slice(0, 8)}`;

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

  /** Ligne vers le nord de `km`, à 12 km/h, partie à `start`. */
  function line(lon: number, km: number, start: number): TrackPointDto[] {
    const stepM = (12 / 3.6) * 5;
    return Array.from({ length: Math.round((km * 1000) / stepM) + 1 }, (_, i) => ({
      lat: 44 + (i * stepM) / 111_195,
      lon,
      t: start + i * 5000,
      alt: 100,
      accuracy: 5,
    }));
  }

  async function run(client: Client, points: TrackPointDto[]) {
    const res = await client
      .post('/api/v1/activities')
      .send({ clientId: randomUUID(), kind: 'run', points })
      .expect(200);
    return activityResultSchema.parse(res.body);
  }

  async function createCrew(client: Client, name: string, tag = 'RUN') {
    return crewSchema.parse(
      (await client.post('/api/v1/crews').send({ name, tag }).expect(201)).body,
    );
  }

  async function myCrew(client: Client) {
    return myCrewResponseSchema.parse((await client.get('/api/v1/crews/mine').expect(200)).body)
      .crew;
  }

  it('crée une équipe, la fait rejoindre, et transmet la responsabilité au départ', async () => {
    const ada = await player('Ada');
    const eve = await player('Eve');
    expect(await myCrew(ada)).toBeNull();

    const name = uniqueName('Les Foulées');
    const crew = await createCrew(ada, name, 'lf1');
    expect(crew).toMatchObject({ name, tag: 'LF1', memberCount: 1, maxMembers: 30 });
    expect(crew.members).toEqual([
      {
        playerId: ada.user.id,
        displayName: 'Ada',
        // Créature active montrée à l'équipe : le starter choisi, au niveau 1.
        activeCreature: { speciesId: 'aquajet', level: 1 },
        role: 'owner',
        raidPoints: 0,
        isMe: true,
      },
    ]);

    // Même nom à la casse près, ou seconde équipe : refusés.
    const taken = await eve.post('/api/v1/crews').send({ name: name.toUpperCase(), tag: 'XX' });
    expect(taken.status).toBe(409);
    expect(errorCode(taken.body)).toBe('CREW_NAME_TAKEN');
    const second = await ada.post('/api/v1/crews').send({ name: uniqueName('Autre'), tag: 'XX' });
    expect(errorCode(second.body)).toBe('CREW_ALREADY_MEMBER');
    const badTag = await eve
      .post('/api/v1/crews')
      .send({ name: uniqueName('Sigle'), tag: 'trop-long' });
    expect(badTag.status).toBe(400);

    const listed = crewListResponseSchema.parse(
      (await eve.get(`/api/v1/crews?search=${encodeURIComponent(name.slice(-8))}`).expect(200))
        .body,
    );
    expect(listed.items).toEqual([expect.objectContaining({ id: crew.id, memberCount: 1 })]);
    // Invitation (ADR 0034) : le code, visible des membres, retrouve l'équipe ; la liste
    // publique ne le montre pas.
    expect(crewInviteCodeSchema.parse(crew.inviteCode)).toBe(crew.inviteCode);
    expect(listed.items[0]).not.toHaveProperty('inviteCode');
    const spaced = `${crew.inviteCode.slice(0, 3)} ${crew.inviteCode.slice(3)}`.toLowerCase();
    const invited = crewSummarySchema.parse(
      (await eve.get(`/api/v1/crews/invites/${encodeURIComponent(spaced)}`).expect(200)).body,
    );
    expect(invited).toMatchObject({ id: crew.id, name, memberCount: 1, maxMembers: 30 });
    const unknownCode = crew.inviteCode === 'AAAAAA' ? 'CCCCCC' : 'AAAAAA';
    const unknown = await eve.get(`/api/v1/crews/invites/${unknownCode}`);
    expect(unknown.status).toBe(404);
    expect(errorCode(unknown.body)).toBe('CREW_INVITE_NOT_FOUND');
    expect((await eve.get('/api/v1/crews/invites/SSSSSS')).status).toBe(400);

    // Le sigle, tapé en minuscules, retrouve aussi l'équipe.
    const byTag = crewListResponseSchema.parse(
      (await eve.get('/api/v1/crews?search=lf1').expect(200)).body,
    );
    expect(byTag.items.map((item) => item.id)).toContain(crew.id);

    const joined = crewSchema.parse(
      (await eve.post(`/api/v1/crews/${crew.id}/join`).expect(200)).body,
    );
    expect(joined.members.map((member) => [member.displayName, member.role, member.isMe])).toEqual([
      ['Ada', 'owner', false],
      ['Eve', 'member', true],
    ]);
    expect(errorCode((await eve.post(`/api/v1/crews/${crew.id}/join`)).body)).toBe(
      'CREW_ALREADY_MEMBER',
    );

    // La responsable part : Eve, la plus ancienne restante, prend sa place.
    await ada.post('/api/v1/crews/leave').expect(204);
    expect(await myCrew(ada)).toBeNull();
    expect((await myCrew(eve))?.members).toEqual([
      expect.objectContaining({ displayName: 'Eve', role: 'owner' }),
    ]);
    expect(errorCode((await ada.post('/api/v1/crews/leave')).body)).toBe('CREW_NOT_MEMBER');

    // La dernière membre part : l'équipe disparaît.
    await eve.post('/api/v1/crews/leave').expect(204);
    const gone = await ada.post(`/api/v1/crews/${crew.id}/join`);
    expect(gone.status).toBe(404);
    expect(errorCode(gone.body)).toBe('CREW_NOT_FOUND');
  });

  it('laisse le responsable exclure un membre, qui ne peut pas revenir avant 7 jours', async () => {
    const ada = await player('Ada');
    const eve = await player('Eve');
    const bob = await player('Bob');
    const outsider = await player('Zoé');
    const crew = await createCrew(ada, uniqueName('Exclusion'), 'EX');
    await eve.post(`/api/v1/crews/${crew.id}/join`).expect(200);
    await bob.post(`/api/v1/crews/${crew.id}/join`).expect(200);
    const device = 'ExponentPushToken[exclusion-test]';
    await eve
      .put('/api/v1/notifications/devices')
      .send({ token: device, platform: 'android' })
      .expect(204);
    const exclude = (client: Client, playerId: string) =>
      client.post(`/api/v1/crews/members/${playerId}/exclude`);

    // Un simple membre ne peut pas exclure.
    const notOwner = await exclude(bob, eve.user.id);
    expect(notOwner.status).toBe(403);
    expect(errorCode(notOwner.body)).toBe('CREW_NOT_OWNER');
    // Sans équipe : rien à faire. Joueur d'ailleurs : introuvable. Soi-même : quitter.
    expect(errorCode((await exclude(outsider, eve.user.id)).body)).toBe('CREW_NOT_MEMBER');
    const stranger = await exclude(ada, outsider.user.id);
    expect(stranger.status).toBe(404);
    expect(errorCode(stranger.body)).toBe('CREW_MEMBER_NOT_FOUND');
    expect(errorCode((await exclude(ada, ada.user.id)).body)).toBe('CREW_CANNOT_EXCLUDE_SELF');
    expect((await exclude(ada, 'pas-un-uuid')).status).toBe(400);

    await exclude(ada, eve.user.id).expect(204);
    expect(await myCrew(eve)).toBeNull();
    expect((await myCrew(ada))?.members.map((member) => member.displayName)).toEqual([
      'Ada',
      'Bob',
    ]);
    expect(
      await prisma.pushNotification.findFirst({
        where: { playerId: eve.user.id, kind: 'crew-excluded' },
      }),
    ).toMatchObject({ url: '/crew' });

    // Elle ne revient pas tout de suite, mais peut rejoindre une autre équipe.
    const back = await eve.post(`/api/v1/crews/${crew.id}/join`);
    expect(back.status).toBe(409);
    expect(errorCode(back.body)).toBe('CREW_EXCLUDED');
    await prisma.crewExclusion.update({
      where: { crewId_playerId: { crewId: crew.id, playerId: eve.user.id } },
      data: { excludedAt: new Date(Date.now() - 8 * DAY_MS) },
    });
    await eve.post(`/api/v1/crews/${crew.id}/join`).expect(200);
  });

  it('refuse une équipe complète', async () => {
    const ada = await player('Ada');
    const crew = await createCrew(ada, uniqueName('Complet'));
    // 29 membres posés directement : la limite est de 30.
    for (let index = 0; index < 29; index += 1) {
      const member = await signUp(app, `M${index}`);
      await prisma.player.create({ data: { userId: member.user.id } });
      await prisma.crewMember.create({ data: { crewId: crew.id, playerId: member.user.id } });
    }
    const late = await player('Zoé');
    const res = await late.post(`/api/v1/crews/${crew.id}/join`);
    expect(res.status).toBe(409);
    expect(errorCode(res.body)).toBe('CREW_FULL');
  });

  it('fait tomber le boss de la semaine avec les kilomètres de l’équipe', async () => {
    const ada = await player('Ada');
    await createCrew(ada, uniqueName('Raid'));
    const before = await myCrew(ada);
    expect(before?.raid).toMatchObject({ hp: 100, damage: 0, done: false, claimed: false });
    const early = await ada.post('/api/v1/crews/raid/claim');
    expect(early.status).toBe(409);
    expect(errorCode(early.body)).toBe('CREW_RAID_NOT_DONE');

    // 10,5 km dans la semaine en cours : 100 points, les PV du boss d'une équipe d'une personne.
    const weekStart = Date.parse(`${before?.raid.weekStart ?? ''}T00:00:00Z`);
    const start = Math.max(weekStart + 60_000, Date.now() - 70 * 60_000);
    await run(ada, line(freshLon(), 10.5, start));
    const after = await myCrew(ada);
    expect(after?.raid).toMatchObject({ damage: 100, done: true, claimed: false });
    expect(after?.members[0]?.raidPoints).toBe(100);

    const profile = async () =>
      playerSchema.parse((await ada.get('/api/v1/player').expect(200)).body);
    const foulees = (await profile()).foulees;
    const claimed = crewRaidSchema.parse(
      (await ada.post('/api/v1/crews/raid/claim').expect(200)).body,
    );
    expect(claimed).toMatchObject({ done: true, claimed: true });
    const rewarded = await profile();
    expect(rewarded.foulees).toBe(foulees + 150);
    expect(rewarded.essences[claimed.bossType]).toBeGreaterThanOrEqual(20);

    // Une seule récompense par semaine.
    await ada.post('/api/v1/crews/raid/claim').expect(200);
    expect((await profile()).foulees).toBe(foulees + 150);
    expect((await myCrew(ada))?.raid.claimed).toBe(true);
  });

  it('prévient chaque membre une seule fois quand le boss tombe', async () => {
    const ada = await player('Ada');
    const eve = await player('Eve');
    const crew = await createCrew(ada, uniqueName('Alerte'));
    await eve.post(`/api/v1/crews/${crew.id}/join`).expect(200);
    for (const [client, token] of [
      [ada, 'ExponentPushToken[raid-ada]'],
      [eve, 'ExponentPushToken[raid-eve]'],
    ] as const) {
      await client
        .put('/api/v1/notifications/devices')
        .send({ token, platform: 'android' })
        .expect(204);
    }
    const raidNotices = (playerId: string) =>
      prisma.pushNotification.count({ where: { playerId, kind: 'crew-raid-done' } });

    const before = await myCrew(ada);
    const hp = before?.raid.hp ?? 0;
    const weekStart = Date.parse(`${before?.raid.weekStart ?? ''}T00:00:00Z`);
    // Juste assez de kilomètres pour le boss (10 dégâts par km entamé), d'une seule sortie.
    const km = hp / 10 + 0.5;
    const start = Math.max(weekStart + 60_000, Date.now() - (km / 12 + 0.3) * 3600_000);
    await run(ada, line(freshLon(), km, start));
    expect((await myCrew(ada))?.raid.done).toBe(true);
    expect(await raidNotices(ada.user.id)).toBe(1);
    expect(await raidNotices(eve.user.id)).toBe(1);
    expect(
      await prisma.pushNotification.findFirst({
        where: { playerId: eve.user.id, kind: 'crew-raid-done' },
      }),
    ).toMatchObject({ title: 'Boss vaincu !', url: '/crew' });

    // Boss déjà tombé : une autre sortie de la semaine ne renotifie pas.
    await run(eve, line(freshLon(), 1.5, Date.now() - 10 * 60_000));
    expect(await raidNotices(ada.user.id)).toBe(1);
    expect(await raidNotices(eve.user.id)).toBe(1);
  });

  it('n’assiège ni n’attaque la zone d’un allié, et montre le sigle de l’équipe', async () => {
    const lon = freshLon();
    const ada = await player('Ada');
    const eve = await player('Eve');
    const today = Math.floor(Date.now() / DAY_MS) * DAY_MS;
    await run(ada, line(lon, 1.2, today - 2 * DAY_MS + 9 * 3600 * 1000));
    await prisma.zone.updateMany({ where: { ownerId: ada.user.id }, data: { shieldUntil: null } });
    const crew = await createCrew(ada, uniqueName('Alliés'), 'ALY');
    await eve.post(`/api/v1/crews/${crew.id}/join`).expect(200);

    // Eve traverse toute la zone d'Ada : rien ne se passe entre alliées.
    const crossing = await run(eve, line(lon, 1.2, today - DAY_MS + 9 * 3600 * 1000));
    expect(crossing.territory).toMatchObject({ takenCells: 0, capturedCells: 0, sieges: [] });

    const box = `minLat=43.99&maxLat=44.03&minLon=${lon - 0.01}&maxLon=${lon + 0.01}`;
    const cells = territoryCellsResponseSchema.parse(
      (await eve.get(`/api/v1/territory/cells?${box}`).expect(200)).body,
    );
    expect(cells.items.length).toBeGreaterThan(0);
    expect(cells.items.every((cell) => cell.ally && cell.crewTag === 'ALY')).toBe(true);

    const zone = zoneListResponseSchema.parse((await ada.get('/api/v1/zones').expect(200)).body)
      .items[0];
    const assault = await eve.post(`/api/v1/zones/${zone?.id}/assault`);
    expect(assault.status).toBe(404);
  });
});
