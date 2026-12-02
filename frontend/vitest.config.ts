import { defineConfig } from 'vitest/config';

/* Test-only config: kept separate from vite.config.ts so the production
   build never loads the test runner (and the tests never load Tailwind). */
export default defineConfig({
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.ts', 'scripts/**/*.test.ts'],
    restoreMocks: true,
    clearMocks: true,
  },
});
