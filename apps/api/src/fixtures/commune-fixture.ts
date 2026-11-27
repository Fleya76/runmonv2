/**
 * Données de démonstration autour d'une commune, en développement uniquement.
 *
 *   pnpm --filter @runmon/api fixture:commune --email moi@example.com \
 *     [--commune Saint-Ouen-du-Tilleul] [--postcode 27670] [--runs 12] [--rivals 4]
 *     [--rival-runs 8] [--terrain] [--reset]
 *
 * Crée des rivaux fictifs installés dans la commune (avec une équipe), puis de fausses
 * sorties pour eux et pour le compte donné, datées des 28 derniers jours. Les sorties passent
 * par l'ingestion réelle (`ActivitiesService.ingest`) : XP, rencontres, cellules, zones et
 * sièges sont calculés par les règles du jeu, comme pour une vraie sortie.
 *
 * Les sorties sont reçues « maintenant » (les contraintes de la base supposent l'heure
 * réelle) : les rivaux courent d'abord, leurs boucliers sont levés, puis les sorties du
 * compte traversent leurs zones et lancent de vrais sièges, jouables pendant 24 h.
 *
 * Rejouable : les tracés sont tirés d'une graine (code INSEE) et les sorties ont un
 * identifiant stable (`fixture:<insee>:<n>`) ; une sortie déjà enregistrée n'est pas refaite.
 * `--reset` supprime d'abord les rivaux de la commune (et tout ce qui leur appartient).
 * `--terrain` interroge Overpass pour les milieux traversés (lent, limité en débit).
 */
import 'reflect-metadata';
import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { NestFactory } from '@nestjs/core';
import { registerRequestSchema, type TrackPointDto } from '@runmon/contracts';
import { STARTER_IDS, type StarterId } from '@runmon/game-core';
import { AppModule } from '../app.module.js';
import { PrismaService } from '../common/database/prisma.service.js';
import { ActivitiesService } from '../modules/activities/index.js';
import { AuthService } from '../modules/auth/index.js';
import { CrewsService } from '../modules/crews/index.js';
import { PlayerService } from '../modules/player/index.js';
import { type Commune, fetchCommune } from './commune.js';
import {
  between,
  distanceM,
  type LatLon,
  loopTrack,
  randomPointInside,
  seededRandom,
  seedFrom,
} from './geo.js';

const DAY_MS = 24 * 3600 * 1000;
/** Fenêtre des sorties : la carte oublie une cellule non recourue depuis 30 jours. */
const WINDOW_DAYS = 28;
const RIVAL_NAMES = [
  'Lièvre du Tilleul',
  'Brume de Seine',
  'Trail Normand',
  'Coureuse 27',
  'Sentier Vert',
  'Pied Léger',
  'Renard des Bois',
  'Allure Libre',
];

const say = (line: string) => process.stdout.write(`${line}\n`);

interface Options {
  email: string;
  commune: string;
  postcode: string;
  runs: number;
  rivals: number;
  rivalRuns: number;
  terrain: boolean;
  reset: boolean;
}

interface PlannedRun {
  ownerId: string;
  owner: string;
  externalId: string;
  kind: 'run' | 'walk';
  points: TrackPointDto[];
}

function readOptions(): Options {
  const { values } = parseArgs({
    options: {
      email: { type: 'string' },
      commune: { type: 'string', default: 'Saint-Ouen-du-Tilleul' },
      postcode: { type: 'string', default: '27670' },
      runs: { type: 'string', default: '12' },
      rivals: { type: 'string', default: '4' },
      'rival-runs': { type: 'string', default: '8' },
      terrain: { type: 'boolean', default: false },
      reset: { type: 'boolean', default: false },
    },
  });
  if (!values.email) throw new Error('--email requis : le compte qui reçoit les fausses sorties.');
  const count = (name: string, raw: string, max: number) => {
    const value = Number(raw);
    if (!Number.isInteger(value) || value < 0 || value > max) {
      throw new Error(`--${name} : entier entre 0 et ${max} attendu.`);
    }
    return value;
  };
  return {
    email: values.email.trim().toLowerCase(),
    commune: values.commune,
    postcode: values.postcode,
    runs: count('runs', values.runs, WINDOW_DAYS),
    rivals: count('rivals', values.rivals, RIVAL_NAMES.length),
    rivalRuns: count('rival-runs', values['rival-runs'], WINDOW_DAYS),
    terrain: values.terrain,
    reset: values.reset,
  };
}

/**
 * Sorties d'un joueur : une par jour au plus, sur des jours tirés dans la fenêtre,
 * en boucle depuis son domicile, entre 7 h et 19 h (heure de Paris approchée).
 */
function planFor(
  owner: { id: string; name: string; home: LatLon },
  count: number,
  commune: Commune,
  externalPrefix: string,
  today: number,
): PlannedRun[] {
  const random = seededRandom(seedFrom(`${commune.code}:${externalPrefix}`));
  const days = Array.from({ length: WINDOW_DAYS }, (_, i) => i + 1)
    .map((day) => ({ day, order: random() }))
    .sort((a, b) => a.order - b.order)
    .slice(0, count)
    .map(({ day }) => day);
  return days.map((daysAgo, n) => {
    const walk = random() < 0.2;
    const startMs = today - daysAgo * DAY_MS + Math.round(between(random, 6, 18) * 3600 * 1000);
    return {
      ownerId: owner.id,
      owner: owner.name,
      externalId: `fixture:${commune.code}:${externalPrefix}:${n + 1}`,
      kind: walk ? 'walk' : 'run',
      points: loopTrack({
        home: owner.home,
        distanceM: walk ? between(random, 2_500, 5_000) : between(random, 3_000, 10_000),
        speedKmh: walk ? between(random, 4.5, 6) : between(random, 9, 13),
        startMs,
        random,
        rings: commune.rings,
      }),
    };
  });
}

async function main() {
  if (existsSync('.env')) process.loadEnvFile('.env');
  if (process.env.NODE_ENV === 'production' || process.env.NODE_ENV === 'staging') {
    throw new Error('Données de démonstration : jamais en staging ni en production.');
  }
  const options = readOptions();
  // Pas d'envoi de notifications ni d'import Strava pendant la génération ; logs discrets.
  Object.assign(process.env, {
    LOG_LEVEL: 'warn',
    PUSH_DISPATCH_INTERVAL_MS: '0',
    STRAVA_IMPORT_INTERVAL_MS: '0',
    ...(options.terrain ? {} : { TERRAIN_PROVIDER: 'none' }),
  });

  const commune = await fetchCommune(options.commune, options.postcode);
  say(`Commune : ${commune.name} (INSEE ${commune.code})`);

  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn'] });
  try {
    const prisma = app.get(PrismaService);
    const auth = app.get(AuthService);
    const players = app.get(PlayerService);
    const crews = app.get(CrewsService);
    const activities = app.get(ActivitiesService);

    const me = await prisma.user.findUnique({ where: { email: options.email } });
    if (!me) throw new Error(`Aucun compte ${options.email} : créez-le d'abord dans l'app.`);
    await ensurePlayer(prisma, players, me.id, 'aquajet');

    const rivalEmail = (index: number) => `fixture-${commune.code}-${index + 1}@example.com`;
    const crewName = `Lièvres ${commune.code}`;
    if (options.reset) {
      const { count } = await prisma.user.deleteMany({
        where: { email: { in: RIVAL_NAMES.map((_, i) => rivalEmail(i)) } },
      });
      // Leur équipe, vidée de ses membres, n'a plus de responsable.
      await prisma.crew.deleteMany({ where: { name: crewName, members: { none: {} } } });
      say(`${count} rival(aux) supprimé(s).`);
    }

    // Rivaux : comptes fictifs, domicile tiré dans la commune, loin les uns des autres.
    const random = seededRandom(seedFrom(`${commune.code}:rivals`));
    const homes: LatLon[] = [commune.centre];
    const rivals: { id: string; name: string; home: LatLon }[] = [];
    for (const [index, name] of RIVAL_NAMES.slice(0, options.rivals).entries()) {
      const email = rivalEmail(index);
      let user = await prisma.user.findUnique({ where: { email } });
      if (!user) {
        const input = registerRequestSchema.parse({
          email,
          // Comptes de démonstration : pas faits pour se connecter.
          password: randomBytes(24).toString('base64url'),
          displayName: name,
          transport: 'token',
        });
        ({ user } = await auth.register(input, 'fixture'));
      }
      await ensurePlayer(
        prisma,
        players,
        user.id,
        STARTER_IDS[index % STARTER_IDS.length] ?? 'aquajet',
      );
      let home = randomPointInside(commune.rings, random);
      for (
        let attempt = 0;
        attempt < 50 && homes.some((h) => distanceM(h, home) < 800);
        attempt++
      ) {
        home = randomPointInside(commune.rings, random);
      }
      homes.push(home);
      rivals.push({ id: user.id, name, home });
    }

    // Les deux premiers rivaux courent ensemble : leurs cellules sont alliées.
    const [captain, mate] = rivals;
    if (captain && mate) {
      const crew =
        (await crews.mine(captain.id)) ??
        (await crews.create(captain.id, { name: crewName, tag: 'LVR' }));
      if (!(await crews.mine(mate.id))) await crews.join(mate.id, crew.crew.id);
    }

    const today = Math.floor(Date.now() / DAY_MS) * DAY_MS;
    const chronological = (runs: PlannedRun[]) =>
      runs.sort((a, b) => (a.points[0]?.t ?? 0) - (b.points[0]?.t ?? 0));
    const rivalPlan = chronological(
      rivals.flatMap((rival, i) =>
        planFor(rival, options.rivalRuns, commune, `rival${i + 1}`, today),
      ),
    );
    const myPlan = chronological(
      planFor(
        { id: me.id, name: me.displayName, home: commune.centre },
        options.runs,
        commune,
        'me',
        today,
      ),
    );

    const pendingBefore = await prisma.pushNotification.findMany({
      where: { status: 'pending' },
      select: { id: true },
    });

    let created = 0;
    const ingestAll = async (runs: PlannedRun[]) => {
      for (const run of runs) {
        const existing = await prisma.activity.findUnique({
          where: {
            ownerId_source_externalId: {
              ownerId: run.ownerId,
              source: 'app',
              externalId: run.externalId,
            },
          },
          select: { id: true },
        });
        if (existing) continue;
        const record = await activities.ingest(run.ownerId, {
          source: 'app',
          externalId: run.externalId,
          kind: run.kind,
          points: run.points,
        });
        created += 1;
        const day = record.startedAt.toISOString().slice(0, 16).replace('T', ' ');
        const km = (record.distanceM / 1000).toFixed(1).padStart(5);
        say(
          `  ${day} UTC  ${run.owner.padEnd(18)} ${run.kind.padEnd(4)} ${km} km  ${record.status}`,
        );
      }
    };

    await ingestAll(rivalPlan);
    // Zones des rivaux attaquables tout de suite : les sorties du compte lancent des sièges.
    await prisma.zone.updateMany({
      where: { ownerId: { in: rivals.map((r) => r.id) } },
      data: { shieldUntil: null },
    });
    await ingestAll(myPlan);
    const plan = [...rivalPlan, ...myPlan];

    // Les notifications produites par la génération ne partent pas vers de vrais appareils.
    const silenced = await prisma.pushNotification.updateMany({
      where: { status: 'pending', id: { notIn: pendingBefore.map((n) => n.id) } },
      data: { status: 'skipped', lastError: 'fixture' },
    });

    const [myCells, myZones, rivalCells, sieges] = await Promise.all([
      prisma.cell.count({ where: { ownerId: me.id } }),
      prisma.zone.count({ where: { ownerId: me.id } }),
      prisma.cell.count({ where: { ownerId: { in: rivals.map((r) => r.id) } } }),
      prisma.siege.count({ where: { attackerId: me.id, status: 'pending' } }),
    ]);
    say(`\n${created} sortie(s) créée(s), ${plan.length - created} déjà présente(s).`);
    say(`${me.displayName} : ${myCells} cellules, ${myZones} zone(s), ${sieges} siège(s) à jouer.`);
    say(`Rivaux (${rivals.length}) : ${rivalCells} cellules.`);
    if (silenced.count > 0) say(`${silenced.count} notification(s) de génération non envoyée(s).`);
  } finally {
    await app.close();
  }
}

async function ensurePlayer(
  prisma: PrismaService,
  players: PlayerService,
  userId: string,
  starter: StarterId,
) {
  if (await prisma.player.findUnique({ where: { userId }, select: { userId: true } })) return;
  await players.chooseStarter(userId, starter);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
