import { defineConfig } from 'vitest/config';

// Tests d'intégration : application Nest complète + vraie base PostgreSQL
// créée pour l'exécution puis supprimée (voir test/global-setup.ts).
export default defineConfig({
  test: {
    include: ['test/**/*.int.test.ts'],
    globalSetup: ['test/global-setup.ts'],
    // Une seule base partagée par l'exécution : les fichiers tournent l'un après l'autre.
    fileParallelism: false,
    // Threads plutôt que processus : sous Windows, le processus d'un fichier de test
    // plantait parfois à son démarrage (code 0xC0000409), sans exécuter ses tests.
    pool: 'threads',
    testTimeout: 20_000,
    hookTimeout: 60_000,
  },
});
