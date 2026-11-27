// Tests end-to-end mobiles (Maestro), sur le modèle de Playwright côté web :
// application Android → API compilée → PostgreSQL recréé à chaque lancement.
//
// Prérequis (voir e2e/README.md) : un émulateur Android démarré, l'APK de test
// construit (`pnpm e2e:build`), l'API compilée, Maestro installé, et
// TEST_DATABASE_ADMIN_URL défini (apps/api/.env ou environnement).
//
// Le GPS : les commandes `travel`/`setLocation` de Maestro passent par un fournisseur
// de position fictive, que l'app ignore (détection anti-triche). Ce script alimente
// donc le GPS de l'émulateur lui-même (`adb emu geo fix`) : l'app reçoit des positions
// réelles pour le système, et sa détection reste testée telle qu'elle est livrée.
import { execFile, execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const API_PORT = 3100;
const APK = join('android', 'app', 'build', 'outputs', 'apk', 'release', 'app-release.apk');
const OUTPUT = join('e2e', 'output');
const isWindows = process.platform === 'win32';

// Footing en aller-retour sur 600 m, à 3 m/s, une position toutes les 2 s.
const GPS = { lat: 45.0, lon: 2.35, stepM: 6, lengthM: 600, intervalMs: 2_000 };
const METERS_PER_DEGREE_LAT = 111_195;

function adb(...args) {
  return execFileSync('adb', args, { encoding: 'utf8' }).trim();
}

async function waitForApi(timeoutMs) {
  const url = `http://localhost:${API_PORT}/api/v1/health/ready`;
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      if ((await fetch(url)).ok) return;
    } catch {
      // Pas encore démarrée.
    }
    await new Promise((resolve) => setTimeout(resolve, 1_000));
  }
  throw new Error(`API injoignable sur ${url}`);
}

/** Envoie en continu des positions au GPS de l'émulateur ; renvoie la fonction d'arrêt. */
function startGpsFeeder() {
  let travelled = 0;
  const timer = setInterval(() => {
    travelled += GPS.stepM;
    const cycle = travelled % (2 * GPS.lengthM);
    const offset = cycle <= GPS.lengthM ? cycle : 2 * GPS.lengthM - cycle;
    const lat = GPS.lat + offset / METERS_PER_DEGREE_LAT;
    // Ordre de la console de l'émulateur : longitude, latitude, altitude.
    execFile('adb', ['emu', 'geo', 'fix', String(GPS.lon), lat.toFixed(7), '100'], (error) => {
      if (error) console.error(`GPS de l'émulateur : ${error.message}`);
    });
  }, GPS.intervalMs);
  return () => clearInterval(timer);
}

if (adb('get-state') !== 'device') throw new Error('Aucun émulateur Android connecté (adb).');
if (!existsSync(APK)) throw new Error(`APK de test absent (${APK}) : lancez \`pnpm e2e:build\`.`);

const api = spawn(process.execPath, ['scripts/e2e-server.mjs'], {
  cwd: join('..', 'api'),
  env: {
    ...process.env,
    E2E_API_PORT: String(API_PORT),
    // Pas d'appel réseau vers des services tiers : résultats reproductibles.
    WEATHER_PROVIDER: 'none',
    TERRAIN_PROVIDER: 'none',
  },
  stdio: 'inherit',
});

let stopGps = () => {};
let exitCode = 1;
try {
  await waitForApi(120_000);
  // L'app joint l'API par `localhost` : redirigé vers la machine hôte.
  adb('reverse', `tcp:${API_PORT}`, `tcp:${API_PORT}`);
  adb('install', '-r', APK);
  stopGps = startGpsFeeder();

  mkdirSync(OUTPUT, { recursive: true });
  const maestro = spawn(
    'maestro',
    [
      'test',
      join('e2e', 'flows'),
      '--format',
      'junit',
      '--output',
      join(OUTPUT, 'report.xml'),
      '--debug-output',
      OUTPUT,
      ...process.argv.slice(2),
    ],
    // `maestro` est un script .bat sous Windows.
    { stdio: 'inherit', shell: isWindows },
  );
  exitCode = await new Promise((resolve) => maestro.on('exit', (code) => resolve(code ?? 1)));
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
} finally {
  stopGps();
  // Sous Windows, le signal n'atteint pas l'API lancée par le serveur e2e : on tue l'arbre.
  if (isWindows && api.pid) execFileSync('taskkill', ['/pid', String(api.pid), '/T', '/F']);
  else api.kill('SIGTERM');
}
process.exit(exitCode);
