// Démarre l'API compilée pour les tests end-to-end, sur une base recréée à
// chaque lancement (`runmon_e2e`) et migrée depuis zéro. Jamais en production :
// le script refuse de tourner si NODE_ENV=production.
import { execFileSync, spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import pg from 'pg';

if (process.env.NODE_ENV === 'production') throw new Error('Script réservé aux tests');
if (existsSync('.env')) process.loadEnvFile('.env');

const adminUrl = process.env.TEST_DATABASE_ADMIN_URL;
if (!adminUrl) throw new Error('TEST_DATABASE_ADMIN_URL manquant (voir apps/api/.env.example)');

const port = process.env.E2E_API_PORT ?? '3100';
const webOrigin = process.env.E2E_WEB_ORIGIN ?? 'http://localhost:3101';
const databaseUrl = new URL(adminUrl);
databaseUrl.pathname = '/runmon_e2e';

const admin = new pg.Client({ connectionString: adminUrl });
await admin.connect();
await admin.query('DROP DATABASE IF EXISTS runmon_e2e WITH (FORCE)');
await admin.query('CREATE DATABASE runmon_e2e');
await admin.end();

const env = {
  ...process.env,
  NODE_ENV: 'test',
  LOG_LEVEL: 'warn',
  PORT: port,
  DATABASE_URL: databaseUrl.toString(),
  CORS_ORIGINS: webOrigin,
  WEB_APP_URL: webOrigin,
  MAIL_TRANSPORT: 'log',
  AUTH_RATE_LIMIT_PER_MINUTE: '1000',
};

execFileSync(
  process.execPath,
  [join('node_modules', 'prisma', 'build', 'index.js'), 'migrate', 'deploy'],
  {
    env,
    stdio: 'inherit',
  },
);

const api = spawn(process.execPath, ['dist/main.js'], { env, stdio: 'inherit' });
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => api.kill(signal));
api.on('exit', (code) => process.exit(code ?? 0));
