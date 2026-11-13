import { defineConfig } from 'vitest/config';

// Tests unitaires : aucune infrastructure externe.
export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
  },
});
