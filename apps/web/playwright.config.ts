import { defineConfig, devices } from '@playwright/test';

const API_PORT = 3100;
const WEB_PORT = 3101;
const webOrigin = `http://localhost:${WEB_PORT}`;

/**
 * Parcours critiques de bout en bout : navigateur → Next.js → API → PostgreSQL.
 * Prérequis : API compilée (`pnpm turbo run build --filter=@runmon/api`) et
 * TEST_DATABASE_ADMIN_URL défini (apps/api/.env ou environnement).
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: webOrigin,
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: 'node scripts/e2e-server.mjs',
      cwd: '../api',
      url: `http://localhost:${API_PORT}/api/v1/health/ready`,
      env: { E2E_API_PORT: String(API_PORT), E2E_WEB_ORIGIN: webOrigin },
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      command: `pnpm exec next dev --port ${WEB_PORT}`,
      url: `${webOrigin}/login`,
      env: { NEXT_PUBLIC_API_URL: `http://localhost:${API_PORT}` },
      reuseExistingServer: false,
      timeout: 180_000,
    },
  ],
});
