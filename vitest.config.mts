import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      // `server-only` lève une erreur hors bundler React Server : neutralisé en test.
      'server-only': fileURLToPath(new URL('./tests/stubs/server-only.ts', import.meta.url)),
    },
  },
  test: {
    environment: 'jsdom',
    globals: false,
    setupFiles: ['./tests/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}', 'tests/unit/**/*.test.{ts,tsx}'],
    exclude: ['tests/e2e/**', 'node_modules/**'],
    env: { TZ: 'UTC' },
    coverage: {
      provider: 'v8',
      include: ['src/core/**/*.ts', 'src/config/**/*.ts', 'src/features/**/schema.ts'],
      exclude: ['**/*.test.ts', 'src/core/env.ts', 'src/config/theme/fonts.ts'],
      thresholds: { 'src/core/**': { lines: 90, functions: 90, branches: 85, statements: 90 } },
    },
  },
});
