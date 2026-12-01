import { randomUUID } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import {
  missionListResponseSchema,
  activityListResponseSchema,
  bestiaryResponseSchema,
  activityResultSchema,
  battleSchema,
  claimDropResponseSchema,
  creatureListResponseSchema,
  creatureSchema,
  dropListResponseSchema,
  playerSchema,
  speciesListResponseSchema,
  type TrackPointDto,
} from '@runmon/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/common/database/prisma.service.js';
import { errorCode, signUp } from './helpers.js';
import { createTestApp } from './test-app.js';

type Client = Awaited<ReturnType<typeof signUp>>;

const DAY_MS = 24 * 3600 * 1000;
const STEP_S = 5;

let tracks = 0;

/**
 * Ligne droite vers le nord à `speedKmh`, un point toutes les 5 s (≈ 111,2 km par degré).
 * Chaque tracé a sa propre longitude : deux joueurs de tests différents qui courent à la
 * même heure ne forment pas une sortie de groupe par accident.
 */
function track(options: { km: number; speedKmh?: number; start: number }): TrackPointDto[] {
  const speed = options.speedKmh ?? 10;
  const stepM = (speed / 3.6) * STEP_S;
  const points = Math.round((options.km * 1000) / stepM) + 1;
  tracks += 1;
  const lon = 2.35 + tracks * 0.01;
  return Array.from({ length: points }, (_, i) => ({
    lat: 45 + (i * stepM) / 111_195,
    lon,
    t: options.start + i * STEP_S * 1000,
    alt: 100,
    accuracy: 5,
  }));
}

/** Départ à 9 h UTC, `daysAgo` jours avant aujourd'hui (une journée par sortie : pas de plafond). */
function morning(daysAgo: number): number {
  const today = Math.floor(Date.now() / DAY_MS) * DAY_MS;
  return today - daysAgo * DAY_MS + 9 * 3600 * 1000;
}

describe('Jeu : starter, sorties, créatures, rencontres', () => {
  let app: NestExpressApplication;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  async function onboard(client: Client, speciesId = 'aquajet') {
    const res = await client.post('/api/v1/player/starter').send({ speciesId }).expect(201);
    return creatureSchema.parse(res.body);
  }

  async function run(client: Client, points: TrackPointDto[], clientId = randomUUID()) {
    const res = await client
      .post('/api/v1/activities')
      .send({ clientId, kind: 'run', points })
      .expect(200);
    return activityResultSchema.parse(res.body);
  }

  async function creature(client: Client, id: string) {
    return creatureSchema.parse((await client.get(`/api/v1/creatures/${id}`).expect(200)).body);
  }

  describe('catalogue et onboarding', () => {
    it('expose les 89 espèces du Bestiaire', async () => {
      const ada = await signUp(app);
      const res = await ada.get('/api/v1/species').expect(200);
      const { items, rulesVersion } = speciesListResponseSchema.parse(res.body);
      expect(items).toHaveLength(89);
      expect(rulesVersion).toBeGreaterThanOrEqual(1);
      // Les conditions exactes d'apparition restent côté serveur.
      expect(JSON.stringify(res.body)).not.toContain('"spawn"');
    });

    it('fait choisir un starter une seule fois', async () => {
      const ada = await signUp(app);
      const before = playerSchema.parse((await ada.get('/api/v1/player').expect(200)).body);
      expect(before).toMatchObject({
        onboarded: false,
        activeCreatureId: null,
        teamCount: 0,
        runsThisWeek: 0,
        // Sans sortie récente, la première profite du bonus de repos maximal.
        restDays: 2,
      });

      const starter = await onboard(ada, 'florace');
      expect(starter).toMatchObject({
        speciesId: 'florace',
        level: 1,
        xp: 0,
        location: 'team',
        isActive: true,
      });

      const again = await ada.post('/api/v1/player/starter').send({ speciesId: 'aquajet' });
      expect(again.status).toBe(409);
      expect(errorCode(again.body)).toBe('PLAYER_ALREADY_ONBOARDED');

      const after = playerSchema.parse((await ada.get('/api/v1/player').expect(200)).body);
      expect(after).toMatchObject({ onboarded: true, activeCreatureId: starter.id, teamCount: 1 });
    });

    it('refuse un starter qui n’en est pas un', async () => {
      const ada = await signUp(app);
      const res = await ada.post('/api/v1/player/starter').send({ speciesId: 'saumonarque' });
      expect(res.status).toBe(400);
      expect(errorCode(res.body)).toBe('VALIDATION_FAILED');
    });

    it('exige le starter avant la première sortie', async () => {
      const ada = await signUp(app);
      const res = await ada
        .post('/api/v1/activities')
        .send({ clientId: randomUUID(), kind: 'run', points: track({ km: 2, start: morning(1) }) });
      expect(res.status).toBe(409);
      expect(errorCode(res.body)).toBe('PLAYER_NOT_ONBOARDED');
    });
  });

  describe('sorties', () => {
    it('crédite à la créature active la distance validée par le serveur', async () => {
      const ada = await signUp(app);
      const starter = await onboard(ada);
      const result = await run(ada, track({ km: 5, start: morning(1) }));

      expect(result.activity).toMatchObject({ status: 'accepted', source: 'app', kind: 'run' });
      expect(result.activity.distanceM).toBeGreaterThan(4_950);
      expect(result.activity.distanceM).toBeLessThan(5_050);
      expect(result.activity.creditedXp).toBe(result.activity.distanceM);
      expect(result.activity.polyline.length).toBeGreaterThan(10);
      // Première sortie : bonus de repos maximal (2 jours, +30 %), en plus de la distance.
      const bonus = Math.floor(result.activity.creditedXp * 0.3);
      expect(result.restBonus).toEqual({ days: 2, xp: bonus });
      expect(result.gains).toEqual([
        expect.objectContaining({ creatureId: starter.id, xp: result.activity.creditedXp + bonus }),
      ]);

      const updated = await creature(ada, starter.id);
      expect(updated.xp).toBe(result.activity.creditedXp + bonus);
      expect(updated.level).toBeGreaterThan(1);
      expect(updated.metrics.runs).toBe(1);
    });

    it('est idempotente : renvoyer la même sortie ne la compte qu’une fois', async () => {
      const ada = await signUp(app);
      const starter = await onboard(ada);
      const points = track({ km: 3, start: morning(1) });
      const clientId = randomUUID();

      const [first, second] = await Promise.all([
        run(ada, points, clientId),
        run(ada, points, clientId),
      ]);
      const third = await run(ada, points, clientId);
      expect(second.activity.id).toBe(first.activity.id);
      expect(third).toEqual(first);
      expect((await creature(ada, starter.id)).xp).toBe(
        first.activity.creditedXp + first.restBonus.xp,
      );
    });

    it('refuse une sortie en voiture sans rien créditer', async () => {
      const ada = await signUp(app);
      const starter = await onboard(ada);
      const result = await run(ada, track({ km: 10, speedKmh: 60, start: morning(1) }));
      expect(result.activity).toMatchObject({
        status: 'rejected',
        statusReason: 'MOSTLY_TOO_FAST',
        creditedXp: 0,
      });
      expect(result.gains).toEqual([]);
      expect(result.drop).toBeNull();
      expect((await creature(ada, starter.id)).xp).toBe(0);
    });

    it('ne compte pas deux fois une sortie qui en recouvre une autre', async () => {
      const ada = await signUp(app);
      await onboard(ada);
      const start = morning(1);
      await run(ada, track({ km: 5, start }));
      const copy = await run(ada, track({ km: 5, start: start + 30_000 }));
      expect(copy.activity).toMatchObject({ status: 'duplicate', creditedXp: 0 });
    });

    it('plafonne l’XP à 60 km par jour', async () => {
      const ada = await signUp(app);
      await onboard(ada);
      const start = morning(1);
      const long = await run(ada, track({ km: 58, speedKmh: 12, start }));
      expect(long.activity.creditedXp).toBeGreaterThan(57_500);

      const evening = await run(ada, track({ km: 5, start: start + 8 * 3600 * 1000 }));
      expect(evening.activity.status).toBe('accepted');
      expect(long.activity.creditedXp + evening.activity.creditedXp).toBe(60_000);
    });

    it('partage 25 % de l’XP avec le reste de l’équipe', async () => {
      const ada = await signUp(app);
      const starter = await onboard(ada);
      const prisma = app.get(PrismaService);
      const benched = await prisma.creature.create({
        data: { ownerId: ada.user.id, speciesId: 'piaflet', location: 'team' },
      });
      const result = await run(ada, track({ km: 4, start: morning(1) }));
      const credited = result.activity.creditedXp + result.restBonus.xp;
      expect((await creature(ada, starter.id)).xp).toBe(credited);
      expect((await creature(ada, benched.id)).xp).toBe(Math.floor(credited * 0.25));
    });

    it('donne le bonus de repos selon les jours sans sortie', async () => {
      const ada = await signUp(app);
      await onboard(ada);
      await run(ada, track({ km: 2, start: morning(5) }));
      const nextDay = await run(ada, track({ km: 2, start: morning(4) }));
      expect(nextDay.restBonus).toEqual({ days: 0, xp: 0 });
      const afterRest = await run(ada, track({ km: 2, start: morning(2) }));
      expect(afterRest.restBonus).toEqual({
        days: 1,
        xp: Math.floor(afterRest.activity.creditedXp * 0.15),
      });

      // Le profil annonce le repos de la prochaine sortie (dernière sortie : avant-hier).
      const player = playerSchema.parse((await ada.get('/api/v1/player').expect(200)).body);
      expect(player.restDays).toBe(1);
    });

    it('crédite des Essences par type activé et d’affinité, visibles sur le profil', async () => {
      const ada = await signUp(app);
      await onboard(ada);
      const first = await run(ada, track({ km: 4.2, start: morning(2) }));
      // Starter Eau : 1 Essence Eau par km, même sans pluie (règles v6).
      expect(first.essences).toEqual({ normal: 20, water: 4 });
      await run(ada, track({ km: 3.5, start: morning(1) }));
      const player = playerSchema.parse((await ada.get('/api/v1/player').expect(200)).body);
      expect(player.essences).toEqual({ normal: 35, water: 7 });
    });

    it('retire les pauses déclarées de la durée et de la distance', async () => {
      const ada = await signUp(app);
      await onboard(ada);
      const first = track({ km: 2, start: morning(1) });
      const lastFirst = first.at(-1)?.t ?? 0;
      const pause = { from: lastFirst + 1_000, to: lastFirst + 601_000 };
      // Reprise ailleurs (même longitude décalée) : le chemin de la pause ne compte pas.
      const second = track({ km: 2, start: pause.to + 1_000 }).map((point) => ({
        ...point,
        lon: first[0]?.lon ?? point.lon,
      }));
      const res = await ada
        .post('/api/v1/activities')
        .send({
          clientId: randomUUID(),
          kind: 'run',
          points: [...first, ...second],
          pauses: [pause],
        })
        .expect(200);
      const result = activityResultSchema.parse(res.body);
      const span = (second.at(-1)?.t ?? 0) - (first[0]?.t ?? 0);
      expect(result.activity.durationS).toBe(Math.round((span - 600_000) / 1000));
      expect(result.activity.distanceM).toBeGreaterThan(3_950);
      expect(result.activity.distanceM).toBeLessThan(4_050);
    });

    it('cale la mission de course sur la sortie habituelle du joueur (règles v6)', async () => {
      const ada = await signUp(app);
      await onboard(ada);
      // 8 à 10 jours avant : toujours avant le lundi de la semaine en cours.
      for (const daysAgo of [10, 9, 8]) await run(ada, track({ km: 6, start: morning(daysAgo) }));
      const missions = missionListResponseSchema.parse(
        (await ada.get('/api/v1/missions').expect(200)).body,
      );
      const runMission = missions.items.find((item) => item.kind === 'run');
      expect(['move-3k', 'move-5k']).toContain(runMission?.missionId);
      // 18 km sur les 4 semaines d'avant : 4,5 km par semaine, pas de mission de 10 km.
      expect(missions.weekly.items.find((item) => item.kind === 'run')?.missionId).toBe(
        'week-runs-3',
      );
    });

    it('importe une trace GPX : XP et ressources, mais aucun territoire', async () => {
      const ada = await signUp(app);
      const starter = await onboard(ada);
      const points = track({ km: 5, start: morning(2) });
      const clientId = randomUUID();
      const send = () =>
        ada.post('/api/v1/activities').send({ clientId, kind: 'run', source: 'gpx', points });
      const imported = activityResultSchema.parse((await send().expect(200)).body);
      expect(imported.activity).toMatchObject({ status: 'accepted', source: 'gpx' });
      expect(imported.activity.creditedXp).toBeGreaterThan(4_900);
      expect(imported.foulees).toBe(Math.floor(imported.activity.creditedXp / 1000) * 10);
      expect(imported.territory).toEqual({
        capturedCells: 0,
        refreshedCells: 0,
        takenCells: 0,
        sieges: [],
      });
      expect((await creature(ada, starter.id)).xp).toBeGreaterThan(4_900);
      // Réimporter le même fichier ne compte qu'une fois.
      expect(activityResultSchema.parse((await send().expect(200)).body)).toEqual(imported);

      const old = await ada.post('/api/v1/activities').send({
        clientId: randomUUID(),
        kind: 'run',
        source: 'gpx',
        points: track({ km: 5, start: morning(45) }),
      });
      expect(old.status).toBe(409);
      expect(errorCode(old.body)).toBe('ACTIVITY_IMPORT_OUT_OF_RANGE');
    });

    it('refuse une sortie enregistrée datée hors des 30 derniers jours ou dans le futur', async () => {
      // Régression : sans borne, chaque jour passé offrait un nouveau plafond d'XP, et une
      // sortie datée dans le futur comptait pour les missions de toutes les semaines à venir.
      const ada = await signUp(app);
      await onboard(ada);
      const foulees = async () =>
        playerSchema.parse((await ada.get('/api/v1/player').expect(200)).body).foulees;
      const before = await foulees();
      const send = (start: number) =>
        ada.post('/api/v1/activities').send({
          clientId: randomUUID(),
          kind: 'run',
          points: track({ km: 5, start }),
        });

      for (const start of [morning(45), Date.now() + 2 * DAY_MS]) {
        const refused = await send(start);
        expect(refused.status).toBe(409);
        expect(errorCode(refused.body)).toBe('ACTIVITY_IMPORT_OUT_OF_RANGE');
      }
      expect(await foulees()).toBe(before);
      expect((await send(morning(29))).status).toBe(200);
      expect(await foulees()).toBeGreaterThan(before);
    });

    it('reconnaît une sortie de groupe, pour les deux coureurs', async () => {
      const ada = await signUp(app, 'Ada');
      const eve = await signUp(app, 'Eve');
      const adaStarter = await onboard(ada);
      await onboard(eve);
      // Un parcours à part, pour ne croiser aucune autre sortie de la base de test.
      const start = morning(20) + 6 * 3600 * 1000;
      const together = (offsetS: number) =>
        track({ km: 4, start: start + offsetS * 1000 }).map((point) => ({
          ...point,
          lat: point.lat + 3,
          lon: 7.77,
        }));

      const first = await run(ada, together(0));
      expect(first.activity.categories).toEqual(['normal']);

      // Eve envoie la sienne ensuite : même parcours, 30 s plus tard.
      const second = await run(eve, together(30));
      expect(second.activity.categories).toEqual(['social']);
      expect(second.essences).toMatchObject({ social: 20 });

      // Ada reçoit sa sortie de groupe après coup : type, compteur, Essences.
      const updated = activityResultSchema.parse(
        (await ada.get(`/api/v1/activities/${first.activity.id}`).expect(200)).body,
      );
      expect(updated.activity.categories).toEqual(['social']);
      expect(updated.essences).toMatchObject({ social: 20 });
      expect((await creature(ada, adaStarter.id)).metrics.groupRuns).toBe(1);
      const profile = playerSchema.parse((await ada.get('/api/v1/player').expect(200)).body);
      expect(profile.essences.social).toBe(20);

      // Même parcours à une autre heure : pas une sortie de groupe.
      const alone = await run(eve, together(3 * 3600));
      expect(alone.activity.categories).toEqual(['normal']);
    });

    it('liste les sorties de la plus récente à la plus ancienne, avec pagination', async () => {
      const ada = await signUp(app);
      await onboard(ada);
      for (const daysAgo of [3, 2, 1]) await run(ada, track({ km: 1.5, start: morning(daysAgo) }));
      const page1 = activityListResponseSchema.parse(
        (await ada.get('/api/v1/activities?limit=2').expect(200)).body,
      );
      expect(page1.items).toHaveLength(2);
      expect(page1.nextCursor).not.toBeNull();
      const page2 = activityListResponseSchema.parse(
        (await ada.get(`/api/v1/activities?limit=2&cursor=${page1.nextCursor}`).expect(200)).body,
      );
      expect(page2.items).toHaveLength(1);
      expect(page2.nextCursor).toBeNull();
    });
  });

  describe('rencontres', () => {
    /** Enchaîne des sorties de 10 km (70 % de chances de rencontre chacune) jusqu'à un drop. */
    async function firstDrop(client: Client, firstDay = 1) {
      for (let daysAgo = firstDay; daysAgo < firstDay + 15; daysAgo += 1) {
        const result = await run(client, track({ km: 10, start: morning(daysAgo) }));
        if (result.drop) return result.drop;
      }
      throw new Error('Aucune rencontre en 15 sorties');
    }

    /** Simule une capture réussie : l'issue d'un vrai combat dépend de l'aléa. */
    async function markCaptured(dropId: string) {
      await app
        .get(PrismaService)
        .drop.update({ where: { id: dropId }, data: { status: 'captured' } });
    }

    it('tire jusqu’à 3 rencontres sur une longue sortie', async () => {
      const ada = await signUp(app);
      await onboard(ada);
      let most = 0;
      for (let daysAgo = 1; daysAgo <= 8 && most < 2; daysAgo += 1) {
        const result = await run(ada, track({ km: 12, start: morning(daysAgo) }));
        expect(result.drops.length).toBeLessThanOrEqual(3);
        expect(result.drop?.id ?? null).toBe(result.drops[0]?.id ?? null);
        most = Math.max(most, result.drops.length);
      }
      // 12 km : trois tirages ; deux rencontres au moins arrivent vite.
      expect(most).toBeGreaterThanOrEqual(2);
      const pending = dropListResponseSchema.parse(
        (await ada.get('/api/v1/drops').expect(200)).body,
      );
      expect(pending.items.length).toBeGreaterThanOrEqual(2);
    });

    it('refuse de garder une créature qui n’a pas été capturée', async () => {
      const ada = await signUp(app);
      await onboard(ada);
      const drop = await firstDrop(ada);
      const res = await ada.post(`/api/v1/drops/${drop.id}/claim`).send({ decision: 'team' });
      expect(res.status).toBe(409);
      expect(errorCode(res.body)).toBe('DROP_NOT_CAPTURED');
    });

    it('garde une créature rencontrée, une seule fois', async () => {
      const ada = await signUp(app);
      await onboard(ada);
      const drop = await firstDrop(ada);
      expect(drop.status).toBe('pending');
      await markCaptured(drop.id);

      const pending = dropListResponseSchema.parse(
        (await ada.get('/api/v1/drops').expect(200)).body,
      );
      expect(pending.items.map((d) => d.id)).toContain(drop.id);

      const claimed = claimDropResponseSchema.parse(
        (await ada.post(`/api/v1/drops/${drop.id}/claim`).send({ decision: 'reserve' }).expect(200))
          .body,
      );
      expect(claimed.drop).toMatchObject({ status: 'kept', creatureId: claimed.creature?.id });
      expect(claimed.creature).toMatchObject({
        speciesId: drop.speciesId,
        location: 'reserve',
        isActive: false,
        level: 1,
      });

      const again = await ada.post(`/api/v1/drops/${drop.id}/claim`).send({ decision: 'team' });
      expect(again.status).toBe(409);
      expect(errorCode(again.body)).toBe('DROP_ALREADY_RESOLVED');
    });

    it('remplit le Bestiaire avec les rencontres et les formes précédentes, par joueur', async () => {
      const ada = await signUp(app, 'Ada');
      const eve = await signUp(app, 'Eve');
      const starter = await onboard(ada);
      await onboard(eve, 'flamorce');
      const bestiary = async (client: Client) =>
        bestiaryResponseSchema.parse((await client.get('/api/v1/bestiary').expect(200)).body);

      expect(await bestiary(ada)).toMatchObject({ seen: ['aquajet'], caught: ['aquajet'] });

      // Une rencontre relâchée reste vue ; une créature évoluée prouve sa forme de base.
      const drop = await firstDrop(ada);
      await ada.post(`/api/v1/drops/${drop.id}/claim`).send({ decision: 'release' }).expect(200);
      await app
        .get(PrismaService)
        .creature.update({ where: { id: starter.id }, data: { speciesId: 'castorrent' } });

      const after = await bestiary(ada);
      expect(after.caught).toEqual(['aquajet', 'castorrent']);
      expect(after.seen).toEqual(expect.arrayContaining(['aquajet', 'castorrent', drop.speciesId]));

      // Le Bestiaire d'Eve ne voit rien de celui d'Ada.
      expect(await bestiary(eve)).toMatchObject({ seen: ['flamorce'], caught: ['flamorce'] });
    });

    it('relâche une créature rencontrée', async () => {
      const ada = await signUp(app);
      await onboard(ada);
      const drop = await firstDrop(ada);
      const released = claimDropResponseSchema.parse(
        (await ada.post(`/api/v1/drops/${drop.id}/claim`).send({ decision: 'release' }).expect(200))
          .body,
      );
      expect(released).toMatchObject({
        drop: { status: 'released', creatureId: null },
        creature: null,
      });
    });

    it('refuse de garder dans une équipe pleine', async () => {
      const ada = await signUp(app);
      await onboard(ada);
      const prisma = app.get(PrismaService);
      await prisma.creature.createMany({
        data: Array.from({ length: 4 }, () => ({
          ownerId: ada.user.id,
          speciesId: 'piaflet',
          location: 'team' as const,
        })),
      });
      const drop = await firstDrop(ada);
      await markCaptured(drop.id);
      const res = await ada.post(`/api/v1/drops/${drop.id}/claim`).send({ decision: 'team' });
      expect(res.status).toBe(409);
      expect(errorCode(res.body)).toBe('CREATURE_TEAM_FULL');
    });

    describe('combats sauvages', () => {
      async function startBattle(client: Client, dropId: string) {
        const res = await client.post(`/api/v1/drops/${dropId}/battle`).expect(200);
        return battleSchema.parse(res.body);
      }

      function play(client: Client, battleId: string, body: object) {
        return client.post(`/api/v1/battles/${battleId}/turns`).send(body);
      }

      it('engage un combat contre la créature rencontrée, une seule fois', async () => {
        const ada = await signUp(app);
        const starter = await onboard(ada);
        const drop = await firstDrop(ada);
        const battle = await startBattle(ada, drop.id);
        expect(battle).toMatchObject({
          mode: 'wild',
          dropId: drop.id,
          status: 'active',
          step: 0,
          turn: 0,
          expecting: 'action',
          result: null,
          events: [],
          // Pas de gain en rencontre ; le décor vient de la sortie du drop.
          rewards: null,
        });
        expect(battle.arena).not.toBeNull();
        const mine = battle.sides.a.fighters[0];
        const wild = battle.sides.b.fighters[0];
        expect(mine).toMatchObject({ creatureId: starter.id });
        expect(mine?.moves).toContain('elan');
        expect(wild).toMatchObject({ creatureId: null, speciesId: drop.speciesId });
        expect(wild?.level).toBe(mine?.level);
        expect(battle.captureChance).toBeGreaterThan(0);

        expect((await startBattle(ada, drop.id)).id).toBe(battle.id);
        const drops = dropListResponseSchema.parse(
          (await ada.get('/api/v1/drops').expect(200)).body,
        );
        expect(drops.items.find((d) => d.id === drop.id)?.battleId).toBe(battle.id);
      });

      it('joue un tour, ignore une action rejouée et refuse une étape inconnue', async () => {
        const ada = await signUp(app);
        await onboard(ada);
        const drop = await firstDrop(ada);
        const battle = await startBattle(ada, drop.id);
        const elan = { step: 0, action: { kind: 'move', move: 'elan' } };

        const first = battleSchema.parse((await play(ada, battle.id, elan).expect(200)).body);
        expect(first.step).toBe(1);
        expect(first.events.some((event) => event.kind === 'move' && event.side === 'a')).toBe(
          true,
        );

        const replayed = battleSchema.parse((await play(ada, battle.id, elan).expect(200)).body);
        expect(replayed).toEqual(first);

        const ahead = await play(ada, battle.id, { step: 7, action: { kind: 'capture' } });
        expect(ahead.status).toBe(409);
        expect(errorCode(ahead.body)).toBe(
          first.status === 'active' ? 'BATTLE_STEP_MISMATCH' : 'BATTLE_ENDED',
        );
        if (first.status === 'active') {
          const unknown = await play(ada, battle.id, {
            step: 1,
            action: { kind: 'move', move: 'foudre' },
          });
          expect(unknown.status).toBe(409);
          expect(errorCode(unknown.body)).toBe('BATTLE_UNKNOWN_MOVE');
        }
      });

      it('laisse partir la créature si le joueur fuit', async () => {
        const ada = await signUp(app);
        await onboard(ada);
        const drop = await firstDrop(ada);
        const battle = await startBattle(ada, drop.id);
        const fled = battleSchema.parse(
          (await play(ada, battle.id, { step: 0, action: { kind: 'flee' } }).expect(200)).body,
        );
        expect(fled).toMatchObject({ status: 'finished', result: 'fled', expiresAt: null });

        const drops = dropListResponseSchema.parse(
          (await ada.get('/api/v1/drops').expect(200)).body,
        );
        expect(drops.items.map((d) => d.id)).not.toContain(drop.id);
        const claim = await ada
          .post(`/api/v1/drops/${drop.id}/claim`)
          .send({ decision: 'release' });
        expect(errorCode(claim.body)).toBe('DROP_ALREADY_RESOLVED');
        const after = await play(ada, battle.id, { step: 1, action: { kind: 'capture' } });
        expect(errorCode(after.body)).toBe('BATTLE_ENDED');
      });

      it('termine en combat rapide et résout la rencontre selon l’issue', async () => {
        const ada = await signUp(app);
        await onboard(ada);
        const drop = await firstDrop(ada);
        const battle = await startBattle(ada, drop.id);
        const done = battleSchema.parse(
          (await play(ada, battle.id, { step: 0, action: { kind: 'auto' } }).expect(200)).body,
        );
        expect(done.status).toBe('finished');
        expect(done.events.at(-1)?.kind).toBe('end');
        expect(['captured', 'escaped', 'lost']).toContain(done.result);

        const claim = await ada
          .post(`/api/v1/drops/${drop.id}/claim`)
          .send({ decision: 'reserve' });
        if (done.result === 'captured') {
          expect(claim.status).toBe(200);
          expect(claimDropResponseSchema.parse(claim.body).creature?.speciesId).toBe(
            drop.speciesId,
          );
        } else {
          expect(errorCode(claim.body)).toBe('DROP_ALREADY_RESOLVED');
        }
        // Rejoué depuis la graine et les actions stockées : le même journal.
        const reread = battleSchema.parse(
          (await ada.get(`/api/v1/battles/${battle.id}`).expect(200)).body,
        );
        expect(reread.events).toEqual(done.events);
      });

      it('termine en combat rapide un combat resté sans action', async () => {
        const ada = await signUp(app);
        await onboard(ada);
        const drop = await firstDrop(ada);
        const battle = await startBattle(ada, drop.id);
        await app.get(PrismaService).battle.update({
          where: { id: battle.id },
          data: { expiresAt: new Date(Date.now() - 1000) },
        });
        const settled = battleSchema.parse(
          (await ada.get(`/api/v1/battles/${battle.id}`).expect(200)).body,
        );
        expect(settled.status).toBe('finished');
        expect(settled.result).not.toBeNull();
      });

      it('refuse un combat sur une rencontre résolue ou sans créature active', async () => {
        const ada = await signUp(app);
        await onboard(ada);
        const drop = await firstDrop(ada);
        await ada.post(`/api/v1/drops/${drop.id}/claim`).send({ decision: 'release' }).expect(200);
        const resolved = await ada.post(`/api/v1/drops/${drop.id}/battle`);
        expect(errorCode(resolved.body)).toBe('DROP_ALREADY_RESOLVED');

        const other = await firstDrop(ada, 20);
        await app.get(PrismaService).creature.updateMany({
          where: { ownerId: ada.user.id },
          data: { isActive: false },
        });
        const inactive = await ada.post(`/api/v1/drops/${other.id}/battle`);
        expect(inactive.status).toBe(409);
        expect(errorCode(inactive.body)).toBe('BATTLE_NO_ACTIVE_CREATURE');
      });
    });
  });

  describe('équipe, réserve et évolution', () => {
    it('garde la créature active dans l’équipe et n’active qu’une créature de l’équipe', async () => {
      const ada = await signUp(app);
      const starter = await onboard(ada);
      const prisma = app.get(PrismaService);
      const reserve = await prisma.creature.create({
        data: { ownerId: ada.user.id, speciesId: 'taupiot', location: 'reserve' },
      });

      const benchActive = await ada
        .post(`/api/v1/creatures/${starter.id}/move`)
        .send({ location: 'reserve' });
      expect(errorCode(benchActive.body)).toBe('CREATURE_ACTIVE_IN_RESERVE');

      const activateReserve = await ada.post(`/api/v1/creatures/${reserve.id}/activate`);
      expect(errorCode(activateReserve.body)).toBe('CREATURE_NOT_IN_TEAM');

      await ada.post(`/api/v1/creatures/${reserve.id}/move`).send({ location: 'team' }).expect(200);
      const active = creatureSchema.parse(
        (await ada.post(`/api/v1/creatures/${reserve.id}/activate`).expect(200)).body,
      );
      expect(active.isActive).toBe(true);
      expect((await creature(ada, starter.id)).isActive).toBe(false);

      const team = creatureListResponseSchema.parse(
        (await ada.get('/api/v1/creatures?location=team').expect(200)).body,
      );
      expect(team.items.map((c) => c.id)).toEqual([reserve.id, starter.id]);
    });

    it('fait évoluer une créature seulement quand niveau et condition sont atteints', async () => {
      const ada = await signUp(app);
      const starter = await onboard(ada, 'aquajet');

      const tooEarly = await ada.post(`/api/v1/creatures/${starter.id}/evolve`);
      expect(tooEarly.status).toBe(409);
      expect(errorCode(tooEarly.body)).toBe('CREATURE_CANNOT_EVOLVE');

      // Niveau 16 et 10 km sous la pluie, posés directement pour le test.
      await app.get(PrismaService).creature.update({
        where: { id: starter.id },
        data: { xp: 110_000, level: 16, metrics: { rainDistanceM: 10_000 } },
      });
      expect((await creature(ada, starter.id)).evolution).toMatchObject({
        canEvolve: true,
        toSpeciesId: 'castorrent',
        progress: 1,
      });
      const evolved = creatureSchema.parse(
        (await ada.post(`/api/v1/creatures/${starter.id}/evolve`).expect(200)).body,
      );
      expect(evolved).toMatchObject({ speciesId: 'castorrent', xp: 110_000, isActive: true });
      expect(evolved.stats.def).toBeGreaterThan(starter.stats.def);
    });

    it('fait évoluer sans la condition de course en payant des Essences', async () => {
      const ada = await signUp(app);
      const starter = await onboard(ada);
      const prisma = app.get(PrismaService);
      await prisma.creature.update({
        where: { id: starter.id },
        data: { xp: 110_000, level: 16 },
      });
      expect((await creature(ada, starter.id)).evolution).toMatchObject({
        canEvolve: false,
        essenceCost: { type: 'water', amount: 40 },
      });

      // Sans corps : la condition de course seule compte.
      const plain = await ada.post(`/api/v1/creatures/${starter.id}/evolve`);
      expect(errorCode(plain.body)).toBe('CREATURE_CANNOT_EVOLVE');

      await prisma.playerEssence.create({
        data: { playerId: ada.user.id, type: 'water', amount: 39 },
      });
      const short = await ada
        .post(`/api/v1/creatures/${starter.id}/evolve`)
        .send({ useEssences: true });
      expect(short.status).toBe(409);
      expect(errorCode(short.body)).toBe('CREATURE_NOT_ENOUGH_ESSENCES');

      await prisma.playerEssence.update({
        where: { playerId_type: { playerId: ada.user.id, type: 'water' } },
        data: { amount: 45 },
      });
      const evolved = creatureSchema.parse(
        (
          await ada
            .post(`/api/v1/creatures/${starter.id}/evolve`)
            .send({ useEssences: true })
            .expect(200)
        ).body,
      );
      expect(evolved.speciesId).toBe('castorrent');
      const player = playerSchema.parse((await ada.get('/api/v1/player').expect(200)).body);
      expect(player.essences).toEqual({ water: 5 });
    });
  });

  describe('accès entre comptes', () => {
    it('ne révèle ni ne modifie les créatures, sorties et rencontres d’un autre joueur', async () => {
      const ada = await signUp(app, 'Ada');
      const eve = await signUp(app, 'Eve');
      const starter = await onboard(ada);
      await onboard(eve);
      const result = await run(ada, track({ km: 10, start: morning(1) }));

      for (const res of [
        await eve.get(`/api/v1/creatures/${starter.id}`),
        await eve.post(`/api/v1/creatures/${starter.id}/activate`),
        await eve.post(`/api/v1/creatures/${starter.id}/evolve`),
        await eve.post(`/api/v1/creatures/${starter.id}/move`).send({ location: 'reserve' }),
      ]) {
        expect(res.status).toBe(404);
        expect(errorCode(res.body)).toBe('CREATURE_NOT_FOUND');
      }
      const activity = await eve.get(`/api/v1/activities/${result.activity.id}`);
      expect(errorCode(activity.body)).toBe('ACTIVITY_NOT_FOUND');
      const list = activityListResponseSchema.parse(
        (await eve.get('/api/v1/activities').expect(200)).body,
      );
      expect(list.items).toEqual([]);

      if (result.drop) {
        const claim = await eve
          .post(`/api/v1/drops/${result.drop.id}/claim`)
          .send({ decision: 'reserve' });
        expect(errorCode(claim.body)).toBe('DROP_NOT_FOUND');
        const steal = await eve.post(`/api/v1/drops/${result.drop.id}/battle`);
        expect(errorCode(steal.body)).toBe('DROP_NOT_FOUND');

        const battle = battleSchema.parse(
          (await ada.post(`/api/v1/drops/${result.drop.id}/battle`).expect(200)).body,
        );
        for (const res of [
          await eve.get(`/api/v1/battles/${battle.id}`),
          await eve
            .post(`/api/v1/battles/${battle.id}/turns`)
            .send({ step: 0, action: { kind: 'flee' } }),
        ]) {
          expect(res.status).toBe(404);
          expect(errorCode(res.body)).toBe('BATTLE_NOT_FOUND');
        }
      }
    });
  });

  describe('contraintes de la base', () => {
    it('interdit un combat terminé sans résultat, ou un drop capturé déjà résolu', async () => {
      const ada = await signUp(app);
      await onboard(ada);
      const prisma = app.get(PrismaService);
      await expect(
        prisma.battle.create({
          data: {
            ownerId: ada.user.id,
            mode: 'wild',
            status: 'finished',
            seed: 1,
            rulesVersion: 1,
            teams: {},
            finishedAt: new Date(),
          },
        }),
      ).rejects.toThrow();
      const result = await run(ada, track({ km: 10, start: morning(1) }));
      if (result.drop) {
        await expect(
          prisma.drop.update({
            where: { id: result.drop.id },
            data: { status: 'captured', resolvedAt: new Date() },
          }),
        ).rejects.toThrow();
      }
    });

    it('interdit deux créatures actives pour un même joueur', async () => {
      const ada = await signUp(app);
      await onboard(ada);
      const prisma = app.get(PrismaService);
      await expect(
        prisma.creature.create({
          data: { ownerId: ada.user.id, speciesId: 'piaflet', location: 'team', isActive: true },
        }),
      ).rejects.toThrow();
    });

    it('interdit une créature active en réserve et un niveau hors bornes', async () => {
      const ada = await signUp(app);
      const prisma = app.get(PrismaService);
      await expect(
        prisma.creature.create({
          data: { ownerId: ada.user.id, speciesId: 'piaflet', location: 'reserve', isActive: true },
        }),
      ).rejects.toThrow();
      await expect(
        prisma.creature.create({
          data: { ownerId: ada.user.id, speciesId: 'piaflet', location: 'team', level: 51 },
        }),
      ).rejects.toThrow();
    });
  });
});
