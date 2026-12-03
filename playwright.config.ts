import { defineConfig } from '@playwright/test';

// Two pages are served: the frozen legacy/index.html on 4174 (the reference) and the built app on 4173.
// TARGET=legacy points the visual tests at the legacy page, to capture their baseline.
const legacy = process.env.TARGET === 'legacy';

export default defineConfig({
  testDir: 'tests',
  testMatch: ['visual/**/*.spec.ts', 'dom/**/*.spec.ts'],
  snapshotPathTemplate: 'tests/visual/baseline/{arg}{ext}',
  fullyParallel: true,
  reporter: [['list']],
  expect: { toHaveScreenshot: { maxDiffPixelRatio: 0.002, animations: 'disabled' } },
  use: {
    baseURL: legacy ? 'http://localhost:4174/' : 'http://localhost:4173/',
    deviceScaleFactor: 1,
  },
  webServer: [
    { command: 'npx vite legacy --port 4174 --strictPort', url: 'http://localhost:4174/', reuseExistingServer: true },
    { command: 'npx vite preview --port 4173 --strictPort', url: 'http://localhost:4173/', reuseExistingServer: true },
  ],
});
