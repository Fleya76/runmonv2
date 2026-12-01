/**
 * Rapport de rétention (ADR 0031) : `pnpm --filter @runmon/api analytics:retention`.
 * Lecture seule. Ne compte que les joueurs qui ont accepté la mesure.
 *
 * N'amorce pas l'application (pas d'import Strava ni d'envoi de notifications) :
 * un client Prisma suffit.
 */
import { existsSync } from 'node:fs';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.js';
import { formatCohorts, type PlayerDays, retentionCohorts } from './retention.js';

async function main() {
  if (existsSync('.env')) process.loadEnvFile('.env');
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL manquante.');
  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: url, options: '-c TimeZone=UTC' }),
  });
  try {
    const players = await prisma.player.findMany({
      where: { analyticsConsent: true },
      select: { createdAt: true, activeDays: { select: { day: true } } },
    });
    const days: PlayerDays[] = players.map((player) => ({
      firstDay: new Date(Math.floor(player.createdAt.getTime() / 86_400_000) * 86_400_000),
      activeDays: player.activeDays.map((row) => row.day),
    }));
    const [registered, onboarded, consenting] = await Promise.all([
      prisma.user.count(),
      prisma.player.count(),
      prisma.player.count({ where: { analyticsConsent: true } }),
    ]);
    process.stdout.write(
      `Comptes : ${registered} ; starter choisi : ${onboarded} ; mesure acceptée : ${consenting}\n\n`,
    );
    process.stdout.write(`${formatCohorts(retentionCohorts(days, new Date()))}\n`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
});
