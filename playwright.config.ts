import { existsSync } from 'node:fs';
import { defineConfig, devices } from '@playwright/test';

// Cloud containers ship one Chromium that does not match the pinned Playwright build. CI installs its own.
const localChromium = process.env.PLAYWRIGHT_CHROMIUM ?? '/opt/pw-browsers/chromium';
const executablePath = !process.env.CI && existsSync(localChromium) ? localChromium : undefined;

export default defineConfig({
  testDir: './e2e',
  // Playwright empties this folder on every run: keep it apart from hand made scripts and screenshots.
  outputDir: './test-results/e2e',
  fullyParallel: false,
  workers: 1,
  timeout: 60_000,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  use: {
    ...devices['Desktop Chrome'],
    baseURL: 'http://127.0.0.1:4173',
    launchOptions: { executablePath, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl'] }
  },
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --port 4173 --strictPort',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: !process.env.CI,
    timeout: 30_000
  }
});