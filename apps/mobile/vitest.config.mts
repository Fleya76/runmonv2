import { defineConfig } from 'vitest/config';

// Tests unitaires de la logique sans React Native (stockage de session,
// politiques réseau…). Les écrans se vérifient sur appareil ou émulateur.
export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
  },
});
