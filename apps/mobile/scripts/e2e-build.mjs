// Construit l'APK des tests end-to-end : build release (JavaScript embarqué, sans Metro),
// API à `http://localhost:3100` (redirigée vers la machine par `adb reverse`), HTTP en
// clair autorisé pour ce build seulement (app.config.ts). Prérequis : JDK 17 et SDK Android.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const isWindows = process.platform === 'win32';
const env = {
  ...process.env,
  RUNMON_E2E: '1',
  // Prioritaire sur apps/mobile/.env : Expo ne remplace pas une variable déjà définie.
  EXPO_PUBLIC_API_URL: 'http://localhost:3100',
  NODE_ENV: 'production',
};
const run = (command, args, cwd = '.') =>
  execFileSync(command, args, { cwd, env, stdio: 'inherit', shell: isWindows });

// `android/` est généré (ignoré par Git). Prebuild sans `--clean` : il réapplique app.config.ts
// sans recréer le dossier, ce qui désynchroniserait les builds C++ (`.cxx`) des dépendances.
// Prebuild réécrit les scripts `android`/`ios` de package.json : on le rétablit à l'identique.
const packageJson = readFileSync('package.json');
try {
  run('pnpm', ['exec', 'expo', 'prebuild', '--platform', 'android', '--no-install']);
} finally {
  writeFileSync('package.json', packageJson);
}
const android = join(process.cwd(), 'android');
// Architecture de l'émulateur seulement : un build bien plus court qu'avec les quatre.
const gradleArgs = ['assembleRelease', '-PreactNativeArchitectures=x86_64'];
if (isWindows) {
  // Chemins de plus de 260 caractères sous node_modules/.pnpm : build C++ déplacé (voir le script).
  env.RUNMON_CXX_DIR = join(process.env.LOCALAPPDATA ?? tmpdir(), 'runmon-cxx');
  gradleArgs.push('--init-script', join(process.cwd(), 'scripts', 'e2e-short-cxx.gradle'));
}
run(join(android, isWindows ? 'gradlew.bat' : 'gradlew'), gradleArgs, android);
