// Sauvegarde la base DATABASE_URL (format custom de pg_dump), la restaure dans
// une base temporaire, puis compare le nombre de lignes de chaque table et
// l'historique des migrations. Une sauvegarde n'est fiable que si sa
// restauration a été testée : à lancer régulièrement, et après chaque
// changement de procédure.
//
//   pnpm --filter @runmon/api db:backup-check [dossier-de-sortie]
//
// Nécessite pg_dump et pg_restore (PATH, ou PG_BIN=dossier des binaires) et
// TEST_DATABASE_ADMIN_URL pour créer la base temporaire.
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import pg from 'pg';

if (existsSync('.env')) process.loadEnvFile('.env');

const sourceUrl = process.env.DATABASE_URL;
const adminUrl = process.env.TEST_DATABASE_ADMIN_URL;
if (!sourceUrl || !adminUrl) throw new Error('DATABASE_URL et TEST_DATABASE_ADMIN_URL sont requis');

const bin = (name) => (process.env.PG_BIN ? join(process.env.PG_BIN, name) : name);
const outputDir = resolve(process.argv[2] ?? 'backups');
mkdirSync(outputDir, { recursive: true });
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const dumpFile = join(outputDir, `runmon-${stamp}.dump`);

console.log(`Sauvegarde → ${dumpFile}`);
execFileSync(bin('pg_dump'), ['--format=custom', '--no-owner', '--file', dumpFile, sourceUrl], {
  stdio: 'inherit',
});
console.log(`  ${(statSync(dumpFile).size / 1024).toFixed(1)} Kio`);

const restoreName = `runmon_restore_check_${randomBytes(4).toString('hex')}`;
const restoreUrl = new URL(adminUrl);
restoreUrl.pathname = `/${restoreName}`;

async function query(url, sql) {
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    return (await client.query(sql)).rows;
  } finally {
    await client.end();
  }
}

async function tableCounts(url) {
  const tables = await query(
    url,
    "SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename",
  );
  const counts = {};
  for (const { tablename } of tables) {
    const [row] = await query(url, `SELECT count(*)::int AS n FROM "${tablename}"`);
    counts[tablename] = row.n;
  }
  return counts;
}

await query(adminUrl, `CREATE DATABASE "${restoreName}"`);
try {
  console.log(`Restauration → ${restoreName}`);
  execFileSync(
    bin('pg_restore'),
    ['--no-owner', '--exit-on-error', '--dbname', restoreUrl.toString(), dumpFile],
    { stdio: 'inherit' },
  );

  const [source, restored] = await Promise.all([
    tableCounts(sourceUrl),
    tableCounts(restoreUrl.toString()),
  ]);
  const tables = [...new Set([...Object.keys(source), ...Object.keys(restored)])].sort();
  let ok = true;
  for (const table of tables) {
    const same = source[table] === restored[table];
    ok &&= same;
    console.log(
      `  ${same ? '✓' : '✗'} ${table}: ${source[table] ?? '-'} → ${restored[table] ?? '-'}`,
    );
  }
  if (!ok) throw new Error('La base restaurée diffère de la source');
  console.log('Restauration vérifiée.');
} finally {
  await query(adminUrl, `DROP DATABASE IF EXISTS "${restoreName}" WITH (FORCE)`);
}
