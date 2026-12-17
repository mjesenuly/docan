import { defineConfig } from '@playwright/test';

// Runs against a local stack: API on :8080 (EXTERNAL_MODE=mock) and the built web served by `vite preview` on :4173,
// which proxies /api to the API. CI starts both (see .github/workflows/ci.yml, job e2e).
export default defineConfig({
  testDir: '.',
  timeout: 60_000,
  retries: 0,
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'report' }]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:4173',
    viewport: { width: 390, height: 844 }, // a phone: Instagram buyers order from phones
    locale: 'ru-RU',
    screenshot: 'on',
    trace: 'retain-on-failure',
    ...(process.env.E2E_CHROME_PATH ? { launchOptions: { executablePath: process.env.E2E_CHROME_PATH } } : {}),
  },
});
