import { defineConfig, devices } from '@playwright/test';

/**
 * Tests de bout en bout (étape 24). Prérequis : base migrée + `npm run db:seed` + `npm run e2e:seed`
 * (comptes de test par rôle). En CI, l'application est construite puis servie par `next start`.
 */
const PORT = Number(process.env.E2E_PORT ?? 3000);
const baseURL = process.env.E2E_BASE_URL ?? `http://localhost:${PORT}`;

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: false, // les parcours CMS partagent la même base
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  timeout: 45_000,
  expect: { timeout: 8_000 },
  use: {
    baseURL,
    locale: 'fr-FR',
    timezoneId: 'Africa/Douala',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'setup', testMatch: /auth\.setup\.ts/ },
    { name: 'visitor', testMatch: /visitor\.spec\.ts/, use: { ...devices['Desktop Chrome'] } },
    { name: 'motion', testMatch: /motion\.spec\.ts/, use: { ...devices['Desktop Chrome'] } },
    { name: 'editor', testMatch: /editor\.spec\.ts/, dependencies: ['setup'], use: { ...devices['Desktop Chrome'], storageState: 'tests/e2e/.auth/editor.json' } },
    { name: 'designer', testMatch: /designer\.spec\.ts/, dependencies: ['setup'], use: { ...devices['Desktop Chrome'], storageState: 'tests/e2e/.auth/designer.json' } },
    { name: 'admin', testMatch: /admin\.spec\.ts/, dependencies: ['setup'], use: { ...devices['Desktop Chrome'], storageState: 'tests/e2e/.auth/admin.json' } },
    { name: 'permissions', testMatch: /permissions\.spec\.ts/, dependencies: ['setup'], use: { ...devices['Desktop Chrome'] } },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: process.env.CI ? `npm run start -- --port ${PORT}` : `npm run dev -- --port ${PORT}`,
        url: `${baseURL}/api/health`,
        reuseExistingServer: !process.env.CI,
        timeout: 180_000,
      },
});
