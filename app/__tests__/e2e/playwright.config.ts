import { defineConfig, type ReporterDescription } from '@playwright/test';
import path from 'node:path';

const out = process.env.E2E_OUT ? path.resolve(process.env.E2E_OUT) : null;

const excludedTags = [
  process.env.E2E_LIVE === '1' ? null : '@live',
  process.env.E2E_LONG === '1' ? null : '@long',
].filter((tag): tag is string => tag !== null);

const reporter: ReporterDescription[] = [
  ['list'],
  ['html', { open: 'never', outputFolder: out ? path.join(out, 'report') : 'playwright-report' }],
];
if (out) reporter.push(['json', { outputFile: path.join(out, 'results.json') }]);

export default defineConfig({
  testDir: './specs',
  outputDir: out ? path.join(out, 'test-results') : 'test-results',
  fullyParallel: false,
  workers: 1,
  forbidOnly: true,
  retries: 0,
  timeout: 90_000,
  expect: { timeout: 15_000 },
  grepInvert: excludedTags.length > 0 ? new RegExp(excludedTags.join('|')) : undefined,
  reporter,
  use: {
    baseURL: 'http://localhost:5173',
    locale: 'en-US',
    timezoneId: 'UTC',
    actionTimeout: 15_000,
    navigationTimeout: 30_000,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chrome-1280x800',
      use: { channel: 'chrome', viewport: { width: 1280, height: 800 } },
    },
    {
      name: 'chrome-1440x900',
      use: { channel: 'chrome', viewport: { width: 1440, height: 900 } },
    },
    {
      name: 'edge-1280x800',
      use: { channel: 'msedge', viewport: { width: 1280, height: 800 } },
      testMatch: ['**/smoke.spec.ts', '**/viewport.spec.ts'],
    },
  ],
  webServer: [
    {
      command: 'npm --prefix ../../client run dev',
      url: 'http://localhost:5173',
      reuseExistingServer: true,
      timeout: 120_000,
      stdout: 'ignore',
      stderr: 'pipe',
    },
    {
      command: 'npm --prefix ../../client start',
      url: 'http://localhost:4173',
      reuseExistingServer: true,
      timeout: 300_000,
      stdout: 'ignore',
      stderr: 'pipe',
    },
  ],
});
