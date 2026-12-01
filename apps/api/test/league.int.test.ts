import { randomUUID } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import {
  activityResultSchema,
  battleSchema,
  claimMissionResponseSchema,
  creatureSchema,
  crewSchema,
  duelListResponseSchema,
  duelSchema,
  leagueProfileSchema,
  missionListResponseSchema,
  missionSchema,
  playerSchema,
} from '@runmon/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/common/database/prisma.service.js';
import { errorCode, signUp } from './helpers.js';
import { createTestApp } from './test-app.js';

type Client = Awaited<ReturnType<typeof signUp>>;

const DAY_MS = 24 * 3600 * 1000;

describe('Jouer partout : Foulées, ligue de duels et missions', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  /** Classement à part pour chaque paire de joueurs : ils ne tirent que l'un l'autre. */
  let nextRating = 20_000;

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

  /** Deux joueurs isolés du reste de la base par leur classement. */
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
    return { ada, eve, rating: nextRating };
  }

  async function profileOf(client: Client) {
    return playerSchema.parse((await client.get('/api/v1/player').expect(200)).body);
  }

  async function startDuel(client: Client) {
    return duelSchema.parse((await client.post('/api/v1/league/duels').expect(200)).body);
  }

  /** Lance un duel et le termine en « Auto ». */
  async function playDuel(client: Client) {
    const duel = await startDuel(client);
    const done = battleSchema.parse(
      (
        await client
          .post(`/api/v1/battles/${duel.battleId}/turns`)
          .send({ step: 0, action: { kind: 'auto' } })
          .expect(200)
      ).body,
    );
    return { duel, battle: done };
  }

  describe('Foulées', () => {
    it('crédite 10 Foulées par km couru', async () => {
      const { client } = await player('Ada');
      const today = Math.floor(Date.now() / DAY_MS) * DAY_MS;
      const start = today - DAY_MS + 9 * 3600 * 1000;
      const stepM = (10 / 3.6) * 5;
      const points = Array.from({ length: Math.round(4_200 / stepM) + 1 }, (_, i) => ({
        lat: 45 + (i * stepM) / 111_195,
        lon: 2.35,
        t: start + i * 5000,
        alt: 100,
        accuracy: 5,
      }));
      const result = activityResultSchema.parse(
        (
          await client
            .post('/api/v1/activities')
            .send({ clientId: randomUUID(), kind: 'run', points })
            .expect(200)
        ).body,
      );
      expect(result.foulees).toBe(40);
      expect(await profileOf(client)).toMatchObject({
        foulees: 40,
        homeXp: { today: 0, cap: 3_000 },
      });
    });
  });

  describe('ligue', () => {
    it('donne un profil de départ et valide l’équipe de défense', async () => {
      const { client: ada, starter } = await player('Ada');
      const { starter: evesStarter } = await player('Eve');
      const profile = leagueProfileSchema.parse((await ada.get('/api/v1/league').expect(200)).body);
      expect(profile).toMatchObject({
        rating: 1_000,
        division: 'bronze',
        wins: 0,
        losses: 0,
        rankedLeft: 5,
        level: 40,
        defense: { creatureIds: [], aiProfile: 'aggressive' },
      });

      const stolen = await ada
        .put('/api/v1/league/defense')
        .send({ creatureIds: [evesStarter.id], aiProfile: 'counter' });
      expect(stolen.status).toBe(409);
      expect(errorCode(stolen.body)).toBe('LEAGUE_INVALID_TEAM');
      const twice = await ada
        .put('/api/v1/league/defense')
        .send({ creatureIds: [starter.id, starter.id], aiProfile: 'counter' });
      expect(errorCode(twice.body)).toBe('LEAGUE_INVALID_TEAM');

      const updated = leagueProfileSchema.parse(
        (
          await ada
            .put('/api/v1/league/defense')
            .send({ creatureIds: [starter.id], aiProfile: 'counter' })
            .expect(200)
        ).body,
      );
      expect(updated.defense).toEqual({ creatureIds: [starter.id], aiProfile: 'counter' });
    });

    it('refuse la ligue avant le choix du starter', async () => {
      const newcomer = await signUp(app);
      const res = await newcomer.post('/api/v1/league/duels');
      expect(res.status).toBe(409);
      expect(errorCode(res.body)).toBe('PLAYER_NOT_ONBOARDED');
    });

    it('joue un duel à niveau égalisé, sans sortie, et met à jour classement et gains', async () => {
      const { ada, eve, rating } = await rivals();
      const duel = await startDuel(ada.client);
      expect(duel).toMatchObject({
        role: 'attacker',
        ranked: true,
        result: null,
        ratingDelta: 0,
        opponentName: 'Eve',
        // Chacun voit la créature active de l'autre (Eve a choisi Flamorce).
        opponentCreature: { speciesId: 'flamorce', level: 1 },
        opponentRating: rating,
      });
      // Un duel en cours est renvoyé tel quel.
      expect((await startDuel(ada.client)).id).toBe(duel.id);

      const battle = battleSchema.parse(
        (await ada.client.get(`/api/v1/battles/${duel.battleId}`).expect(200)).body,
      );
      expect(battle).toMatchObject({ mode: 'duel', duelId: duel.id, captureChance: 0 });
      expect(battle.sides.a.fighters[0]).toMatchObject({ creatureId: ada.starter.id, level: 40 });
      expect(battle.sides.b.fighters[0]).toMatchObject({ creatureId: eve.starter.id, level: 40 });
      // Le défenseur ne voit ni le combat en cours, ni son identifiant.
      expect((await eve.client.get(`/api/v1/battles/${battle.id}`)).status).toBe(404);
      const pendingForEve = duelListResponseSchema.parse(
        (await eve.client.get('/api/v1/league/duels').expect(200)).body,
      );
      expect(pendingForEve.items[0]).toMatchObject({ id: duel.id, battleId: null, result: null });

      const done = battleSchema.parse(
        (
          await ada.client
            .post(`/api/v1/battles/${battle.id}/turns`)
            .send({ step: 0, action: { kind: 'auto' } })
            .expect(200)
        ).body,
      );
      expect(['won', 'lost']).toContain(done.result);
      const won = done.result === 'won';
      // Le combat terminé annonce les gains réellement crédités à l'attaquant.
      expect(done.rewards).toEqual({ foulees: won ? 20 : 5, xp: won ? 600 : 200 });

      const mine = duelListResponseSchema.parse(
        (await ada.client.get('/api/v1/league/duels').expect(200)).body,
      ).items[0];
      expect(mine).toMatchObject({
        id: duel.id,
        role: 'attacker',
        result: won ? 'won' : 'lost',
        ratingDelta: won ? 16 : -16,
      });
      const theirs = duelListResponseSchema.parse(
        (await eve.client.get('/api/v1/league/duels').expect(200)).body,
      ).items[0];
      expect(theirs).toMatchObject({
        id: duel.id,
        role: 'defender',
        result: won ? 'lost' : 'won',
        ratingDelta: won ? -16 : 16,
        opponentName: 'Ada',
        battleId: battle.id,
      });
      // Le niveau d'Ada a pu monter avec l'XP du duel : seule l'espèce est fixe.
      expect(theirs?.opponentCreature?.speciesId).toBe('aquajet');
      const replay = battleSchema.parse(
        (await eve.client.get(`/api/v1/battles/${battle.id}`).expect(200)).body,
      );
      expect(replay).toMatchObject({ perspective: 'defender', result: won ? 'lost' : 'won' });
      // Le défenseur voit ses propres gains : quelques Foulées si sa défense a tenu.
      expect(replay.rewards).toEqual({ foulees: won ? 0 : 5, xp: 0 });

      const adaLeague = leagueProfileSchema.parse(
        (await ada.client.get('/api/v1/league').expect(200)).body,
      );
      expect(adaLeague).toMatchObject({
        rating: rating + (won ? 16 : -16),
        wins: won ? 1 : 0,
        losses: won ? 0 : 1,
        rankedLeft: 4,
      });
      const eveLeague = leagueProfileSchema.parse(
        (await eve.client.get('/api/v1/league').expect(200)).body,
      );
      expect(eveLeague.rating).toBe(rating + (won ? -16 : 16));

      // Gains de l'attaquant : Foulées et XP « Partout » pour sa créature active.
      expect(await profileOf(ada.client)).toMatchObject({
        foulees: won ? 20 : 5,
        homeXp: { today: won ? 600 : 200 },
      });
      const creature = creatureSchema.parse(
        (await ada.client.get(`/api/v1/creatures/${ada.starter.id}`).expect(200)).body,
      );
      expect(creature.xp).toBe(won ? 600 : 200);
      // Une défense réussie rapporte quelques Foulées.
      expect((await profileOf(eve.client)).foulees).toBe(won ? 0 : 5);
    });

    it('rouvre un combat créé sous une ancienne version des règles', async () => {
      const { ada } = await rivals();
      const duel = await startDuel(ada.client);
      await prisma.battle.update({ where: { id: duel.battleId ?? '' }, data: { rulesVersion: 1 } });
      const old = battleSchema.parse(
        (await ada.client.get(`/api/v1/battles/${duel.battleId}`).expect(200)).body,
      );
      expect(old.status).toBe('active');
      // Il se joue jusqu'au bout avec les règles de son époque.
      await ada.client
        .post(`/api/v1/battles/${duel.battleId}/turns`)
        .send({ step: 0, action: { kind: 'auto' } })
        .expect(200);
    });

    it('défie un membre de son équipe, hors classement et sans récompense', async () => {
      const { ada, eve, rating } = await rivals();
      const stranger = await player('Zoé');
      const refuse = async (opponentId: string) => {
        const res = await ada.client.post('/api/v1/league/duels').send({ opponentId });
        expect(res.status).toBe(409);
        expect(errorCode(res.body)).toBe('LEAGUE_INVALID_OPPONENT');
      };
      // Sans équipe commune, pas de défi ; on ne se défie pas soi-même.
      await refuse(eve.client.user.id);
      await refuse(ada.client.user.id);

      const crew = crewSchema.parse(
        (
          await ada.client
            .post('/api/v1/crews')
            .send({ name: `Défi ${rating}`, tag: 'DF' })
            .expect(201)
        ).body,
      );
      await eve.client.post(`/api/v1/crews/${crew.id}/join`).expect(200);
      await refuse(stranger.client.user.id);

      const duel = duelSchema.parse(
        (
          await ada.client
            .post('/api/v1/league/duels')
            .send({ opponentId: eve.client.user.id })
            .expect(200)
        ).body,
      );
      expect(duel).toMatchObject({ ranked: false, opponentName: 'Eve' });
      await ada.client
        .post(`/api/v1/battles/${duel.battleId}/turns`)
        .send({ step: 0, action: { kind: 'auto' } })
        .expect(200);

      const league = leagueProfileSchema.parse(
        (await ada.client.get('/api/v1/league').expect(200)).body,
      );
      expect(league).toMatchObject({ rating, wins: 0, losses: 0 });
      expect(await profileOf(ada.client)).toMatchObject({ foulees: 0, homeXp: { today: 0 } });
    });

    it('ne classe plus au-delà de 5 duels par jour, et plafonne l’XP du jour', async () => {
      const { ada } = await rivals();
      for (let played = 0; played < 5; played += 1) {
        expect((await playDuel(ada.client)).duel.ranked).toBe(true);
      }
      const before = await profileOf(ada.client);
      expect(before.homeXp.today).toBeLessThanOrEqual(3_000);
      const league = leagueProfileSchema.parse(
        (await ada.client.get('/api/v1/league').expect(200)).body,
      );
      expect(league.rankedLeft).toBe(0);

      const sixth = await playDuel(ada.client);
      expect(sixth.duel.ranked).toBe(false);
      const after = await profileOf(ada.client);
      expect(after.foulees).toBe(before.foulees);
      expect(after.homeXp.today).toBe(before.homeXp.today);
      const afterLeague = leagueProfileSchema.parse(
        (await ada.client.get('/api/v1/league').expect(200)).body,
      );
      expect(afterLeague.rating).toBe(league.rating);
    });

    it('offre au défenseur battu une revanche classée, hors quota, une fois et pendant 24 h', async () => {
      const { ada, eve } = await rivals();
      const duelsOf = async (client: Client) =>
        duelListResponseSchema.parse((await client.get('/api/v1/league/duels').expect(200)).body)
          .items;
      // Issue posée pour le test : Ada a battu la défense d'Eve.
      const { duel } = await playDuel(ada.client);
      await prisma.duel.update({ where: { id: duel.id }, data: { result: 'won' } });

      const [defended] = await duelsOf(eve.client);
      expect(defended).toMatchObject({ id: duel.id, role: 'defender', result: 'lost' });
      expect(defended?.revengeUntil).not.toBeNull();
      // L'attaquant n'a pas de revanche à prendre, ni sur le duel d'un autre.
      expect((await duelsOf(ada.client))[0]?.revengeUntil).toBeNull();
      const notMine = await ada.client.post('/api/v1/league/duels').send({ revengeOf: duel.id });
      expect(notMine.status).toBe(404);
      expect(errorCode(notMine.body)).toBe('LEAGUE_DUEL_NOT_FOUND');
      await eve.client
        .post('/api/v1/league/duels')
        .send({ revengeOf: duel.id, opponentId: ada.client.user.id })
        .expect(400);

      // Eve a déjà épuisé son quota : la revanche reste classée et n'y touche pas.
      for (let played = 0; played < 5; played += 1) await playDuel(eve.client);
      const revenge = duelSchema.parse(
        (await eve.client.post('/api/v1/league/duels').send({ revengeOf: duel.id }).expect(200))
          .body,
      );
      expect(revenge).toMatchObject({ ranked: true, isRevenge: true, opponentName: 'Ada' });
      await eve.client
        .post(`/api/v1/battles/${revenge.battleId}/turns`)
        .send({ step: 0, action: { kind: 'auto' } })
        .expect(200);
      expect(
        leagueProfileSchema.parse((await eve.client.get('/api/v1/league').expect(200)).body)
          .rankedLeft,
      ).toBe(0);
      expect((await duelsOf(eve.client)).find((d) => d.id === duel.id)?.revengeUntil).toBeNull();

      // Une seule revanche par duel ; et pas de revanche d'une revanche.
      const twice = await eve.client.post('/api/v1/league/duels').send({ revengeOf: duel.id });
      expect(twice.status).toBe(409);
      expect(errorCode(twice.body)).toBe('LEAGUE_REVENGE_UNAVAILABLE');
      await prisma.duel.update({ where: { id: revenge.id }, data: { result: 'won' } });
      const chained = await ada.client.post('/api/v1/league/duels').send({ revengeOf: revenge.id });
      expect(errorCode(chained.body)).toBe('LEAGUE_REVENGE_UNAVAILABLE');
    });

    it('ferme la revanche après 24 h', async () => {
      const { ada, eve } = await rivals();
      const { duel } = await playDuel(ada.client);
      await prisma.duel.update({
        where: { id: duel.id },
        data: { result: 'won', resolvedAt: new Date(Date.now() - 25 * 3600 * 1000) },
      });
      const late = await eve.client.post('/api/v1/league/duels').send({ revengeOf: duel.id });
      expect(late.status).toBe(409);
      expect(errorCode(late.body)).toBe('LEAGUE_REVENGE_UNAVAILABLE');
    });
  });

  describe('missions', () => {
    async function missionsOf(client: Client) {
      return missionListResponseSchema.parse(
        (await client.get('/api/v1/missions').expect(200)).body,
      );
    }

    it('propose 3 missions par jour, dont une seule de course, remplaçable une fois', async () => {
      const { client } = await player('Ada');
      const first = await missionsOf(client);
      expect(first.items.map((mission) => mission.kind)).toEqual(['run', 'home', 'home']);
      expect(first.rerollsLeft).toBe(1);
      expect(await missionsOf(client)).toEqual(first);

      const run = first.items[0];
      if (!run) throw new Error('mission attendue');
      const replaced = missionSchema.parse(
        (await client.post(`/api/v1/missions/${run.day}/0/reroll`).expect(200)).body,
      );
      expect(replaced.kind).toBe('home');
      const after = await missionsOf(client);
      expect(after.rerollsLeft).toBe(0);
      expect(new Set(after.items.map((mission) => mission.missionId)).size).toBe(3);

      const again = await client.post(`/api/v1/missions/${run.day}/1/reroll`);
      expect(again.status).toBe(409);
      expect(errorCode(again.body)).toBe('MISSION_CANNOT_REROLL');
    });

    it('récompense une mission terminée, une seule fois', async () => {
      const { ada } = await rivals();
      const { items } = await missionsOf(ada.client);
      const day = items[0]?.day ?? '';
      // Mission connue, posée pour le test : « Jouez 1 duel de ligue ».
      await prisma.dailyMission.update({
        where: {
          playerId_day_slot: {
            playerId: ada.client.user.id,
            day: new Date(`${day}T00:00:00Z`),
            slot: 1,
          },
        },
        data: { missionId: 'duel-1' },
      });

      const early = await ada.client.post(`/api/v1/missions/${day}/1/claim`);
      expect(early.status).toBe(409);
      expect(errorCode(early.body)).toBe('MISSION_NOT_COMPLETED');

      await playDuel(ada.client);
      const mission = (await missionsOf(ada.client)).items.find((item) => item.slot === 1);
      expect(mission).toMatchObject({ missionId: 'duel-1', progress: 1, completed: true });

      const before = await profileOf(ada.client);
      const claimed = claimMissionResponseSchema.parse(
        (await ada.client.post(`/api/v1/missions/${day}/1/claim`).expect(200)).body,
      );
      expect(claimed.mission.claimed).toBe(true);
      expect(claimed.granted).toEqual({ foulees: 30, xp: 500 });
      const after = await profileOf(ada.client);
      expect(after.foulees).toBe(before.foulees + 30);
      expect(after.homeXp.today).toBe(before.homeXp.today + 500);

      const twice = await ada.client.post(`/api/v1/missions/${day}/1/claim`);
      expect(twice.status).toBe(409);
      expect(errorCode(twice.body)).toBe('MISSION_ALREADY_CLAIMED');
      expect((await profileOf(ada.client)).foulees).toBe(after.foulees);
    });

    it('propose 4 missions de la semaine et un coffre à partir de 3 terminées', async () => {
      const { ada } = await rivals();
      const { weekly } = await missionsOf(ada.client);
      expect(weekly.items.map((mission) => mission.kind)).toEqual(['run', 'home', 'home', 'home']);
      expect(weekly.chest).toMatchObject({ needed: 3, completed: 0, ready: false, claimed: false });

      const early = await ada.client.post('/api/v1/missions/weekly/1/claim');
      expect(early.status).toBe(409);
      expect(errorCode(early.body)).toBe('MISSION_NOT_COMPLETED');
      const chestEarly = await ada.client.post('/api/v1/missions/weekly/chest/claim');
      expect(errorCode(chestEarly.body)).toBe('MISSION_NOT_COMPLETED');
      expect((await ada.client.post('/api/v1/missions/weekly/7/claim')).status).toBe(404);

      // 12 duels gagnés dans la semaine, posés pour le test : les trois missions sans sortie.
      const eveId = (await prisma.duel.findFirst({ where: { attackerId: ada.client.user.id } }))
        ?.defenderId;
      const other = eveId ?? (await player('Bob')).client.user.id;
      const now = new Date();
      await prisma.duel.createMany({
        data: Array.from({ length: 12 }, () => ({
          attackerId: ada.client.user.id,
          defenderId: other,
          ranked: true,
          result: 'won' as const,
          attackerRating: 1_000,
          defenderRating: 1_000,
          resolvedAt: now,
        })),
      });
      await prisma.battle.createMany({
        data: Array.from({ length: 12 }, () => ({
          ownerId: ada.client.user.id,
          mode: 'duel' as const,
          status: 'finished' as const,
          result: 'won' as const,
          seed: 1,
          rulesVersion: 4,
          teams: {},
          finishedAt: now,
        })),
      });

      const ready = (await missionsOf(ada.client)).weekly;
      const done = ready.items.filter((mission) => mission.completed);
      expect(done.map((mission) => mission.kind)).toEqual(['home', 'home', 'home']);
      expect(ready.chest).toMatchObject({ completed: 3, ready: true });

      const first = done[0];
      if (!first) throw new Error('mission attendue');
      const before = (await profileOf(ada.client)).foulees;
      await ada.client.post(`/api/v1/missions/weekly/${first.slot}/claim`).expect(200);
      expect((await profileOf(ada.client)).foulees).toBe(before + first.foulees);
      const twice = await ada.client.post(`/api/v1/missions/weekly/${first.slot}/claim`);
      expect(errorCode(twice.body)).toBe('MISSION_ALREADY_CLAIMED');

      await ada.client.post('/api/v1/missions/weekly/chest/claim').expect(200);
      expect((await profileOf(ada.client)).foulees).toBe(before + first.foulees + 150);
      const chestTwice = await ada.client.post('/api/v1/missions/weekly/chest/claim');
      expect(errorCode(chestTwice.body)).toBe('MISSION_ALREADY_CLAIMED');
      expect((await missionsOf(ada.client)).weekly.chest.claimed).toBe(true);
    });

    it('répond 404 pour une mission trop ancienne ou inconnue', async () => {
      const { client } = await player('Ada');
      await missionsOf(client);
      const old = await client.post('/api/v1/missions/2020-01-01/0/claim');
      expect(old.status).toBe(404);
      expect(errorCode(old.body)).toBe('MISSION_NOT_FOUND');
      const today = new Date().toISOString().slice(0, 10);
      const unknown = await client.post(`/api/v1/missions/${today}/7/claim`);
      expect(unknown.status).toBe(404);
    });
  });
});
