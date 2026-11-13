import { defineConfig } from 'vitest/config';

// Tests d'intégration : application Nest complète + vraie base PostgreSQL
// créée pour l'exécution puis supprimée (voir test/global-setup.ts).
export default defineConfig({
  test: {
    include: ['test/**/*.int.test.ts'],
    globalSetup: ['test/global-setup.ts'],
    // Une seule base partagée par l'exécution : les fichiers tournent l'un après l'autre.
    fileParallelism: false,
    testTimeout: 20_000,
    hookTimeout: 60_000,
  },
});
