import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end tests against the static export: run `npm run build` first. They use their own
 * port, so a dev server can stay open. Install the browsers once with
 * `npx playwright install chromium webkit firefox`.
 */
const PORT = 4174;

/**
 * On macOS 27, Firefox can't find its own data folder in ~/Library and quits at once with
 * "Could not find profile folder". Giving it one of its own fixes that.
 */
function firefoxEnv(): Record<string, string> | undefined {
  if (process.platform !== 'darwin') return undefined;
  const data = join(tmpdir(), 'toolyana-e2e-firefox');
  mkdirSync(data, { recursive: true });
  return {
    ...(process.env as Record<string, string>),
    MOZ_APP_DATA: data,
    MOZ_LOCAL_APP_DATA: data,
  };
}

export default defineConfig({
  testDir: './e2e',
  globalSetup: './e2e/global-setup.ts',
  timeout: 180_000,
  expect: { timeout: 30_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : [['list']],
  use: {
    baseURL: `http://localhost:${PORT}`,
    acceptDownloads: true,
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
    {
      name: 'firefox',
      use: { ...devices['Desktop Firefox'], launchOptions: { env: firefoxEnv() } },
    },
  ],
  webServer: {
    command: `node scripts/serve-out.mjs ${PORT}`,
    url: `http://localhost:${PORT}/`,
    reuseExistingServer: !process.env.CI,
  },
});
