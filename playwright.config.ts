import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'test/e2e',
  timeout: 120_000,
  retries: process.env.CI ? 2 : 0,
  use: { baseURL: 'http://127.0.0.1:8811' },
  webServer: { command: 'node serve.ts', url: 'http://127.0.0.1:8811', reuseExistingServer: !process.env.CI },
  projects: [{ name: 'desktop', use: devices['Desktop Chrome'] }, { name: 'phone', use: devices['Pixel 7'] }],
});
