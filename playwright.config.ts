import { defineConfig, devices } from '@playwright/test';

const BASE_URL = process.env.E2E_BASE_URL?.trim() || 'http://127.0.0.1:3000';
const START_SERVER = process.env.E2E_START_SERVER !== 'false';
const IS_CI = Boolean(process.env.CI);

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  forbidOnly: IS_CI,
  retries: IS_CI ? 2 : 0,
  timeout: 45_000,
  expect: {
    timeout: 12_000,
  },
  outputDir: 'test-results',
  reporter: [
    ['list'],
    ['html', { outputFolder: 'playwright-report', open: 'never' }],
  ],
  use: {
    baseURL: BASE_URL,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    actionTimeout: 12_000,
    navigationTimeout: 25_000,
  },
  projects: [
    {
      name: 'chromium-desktop',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1280, height: 800 },
      },
    },
    {
      name: 'chromium-mobile',
      testMatch: /public\.spec\.ts/,
      use: {
        ...devices['Pixel 7'],
      },
    },
  ],
  webServer: START_SERVER
    ? {
        command: 'corepack pnpm --filter "./packages/*" build && corepack pnpm --filter @vepari/web dev',
        url: BASE_URL,
        reuseExistingServer: !IS_CI,
        timeout: 120_000,
        env: {
          ...process.env,
          VITE_FIREBASE_ENV: 'development',
          VITE_FIREBASE_USE_EMULATORS: 'true',
          DISABLE_HMR: 'true',
        },
      }
    : undefined,
});
