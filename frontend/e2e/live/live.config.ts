// The live tests (U9-12): the real screens of a running system reached over the web, as a visitor, a member and staff.
//   LIVE_URL=https://trustbaazer.n4server.bid npx playwright test -c e2e/live/live.config.ts smoke      read only: safe on the demonstration site, also on a schedule
//   LIVE_URL=https://the-test-copy.example LIVE_MUTATE=1 npx playwright test -c e2e/live/live.config.ts   the journeys: they pay, hand over, dispute and decide, so only on a copy
// The accounts come from the seed's guide (DEMO_GUIDE, default demo-guide.local.md).
import { defineConfig } from '@playwright/test';

if (!process.env.LIVE_URL) throw new Error('set LIVE_URL to the address of the system to test');

export default defineConfig({
  testDir: '.',
  testMatch: /.*\.live\.ts$/,
  timeout: 120_000,
  expect: { timeout: 15_000 },
  workers: 1,
  retries: 0,
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'live-report' }]],
  outputDir: 'live-results',
  use: { baseURL: process.env.LIVE_URL, locale: 'en-GB', timezoneId: 'Asia/Dhaka', trace: 'retain-on-failure', screenshot: 'only-on-failure' },
});
