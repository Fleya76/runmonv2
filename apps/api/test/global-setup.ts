import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import pg from 'pg';
import type { TestProject } from 'vitest/node';

/**
 * Crée une base PostgreSQL vierge pour cette exécution, y applique toutes les
 * migrations (ce qui vérifie au passage qu'elles passent sur une base vide),
 * puis la supprime à la fin. Les exécutions ne partagent jamais de données.
 */
export default async function setup(project: TestProject): Promise<() => Promise<void>> {
  if (existsSync('.env')) process.loadEnvFile('.env');

  const adminUrl = process.env['TEST_DATABASE_ADMIN_URL'];
  if (!adminUrl) {
    throw new Error(
      'TEST_DATABASE_ADMIN_URL manquant : URL d’un compte PostgreSQL autorisé à créer des bases ' +
        '(voir apps/api/.env.example).',
    );
  }

  const databaseName = `runmon_test_${randomBytes(4).toString('hex')}`;
  const databaseUrl = new URL(adminUrl);
  databaseUrl.pathname = `/${databaseName}`;

  await withAdmin(adminUrl, (client) => client.query(`CREATE DATABASE "${databaseName}"`));

  const prisma = (...args: string[]) =>
    execFileSync(process.execPath, [join('node_modules', 'prisma', 'build', 'index.js'), ...args], {
      env: { ...process.env, DATABASE_URL: databaseUrl.toString() },
      stdio: 'pipe',
    });

  prisma('migrate', 'deploy');

  // Le schéma Prisma doit correspondre exactement à la base obtenue par les
  // migrations : une modification de `schema.prisma` sans migration échoue ici.
  try {
    prisma(
      'migrate',
      'diff',
      '--from-config-datasource',
      '--to-schema',
      'prisma/schema.prisma',
      '--exit-code',
    );
  } catch {
    throw new Error(
      'schema.prisma diffère des migrations : lancer `pnpm --filter @runmon/api db:migrate --name <description>`.',
    );
  }

  project.provide('databaseUrl', databaseUrl.toString());

  return async () => {
    await withAdmin(adminUrl, (client) =>
      client.query(`DROP DATABASE IF EXISTS "${databaseName}" WITH (FORCE)`),
    );
  };
}

async function withAdmin(url: string, fn: (client: pg.Client) => Promise<unknown>): Promise<void> {
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    await fn(client);
  } finally {
    await client.end();
  }
}

declare module 'vitest' {
  export interface ProvidedContext {
    databaseUrl: string;
  }
}
