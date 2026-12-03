import { defineConfig } from '@playwright/test';

// TARGET=legacy drives the frozen legacy/index.html (used to capture the baseline);
// otherwise the built app is served by `vite preview`.
const legacy = process.env.TARGET === 'legacy';

export default defineConfig({
  testDir: 'tests/visual',
  snapshotPathTemplate: 'tests/visual/baseline/{arg}{ext}',
  fullyParallel: true,
  reporter: [['list']],
  expect: { toHaveScreenshot: { maxDiffPixelRatio: 0.002, animations: 'disabled' } },
  use: {
    baseURL: legacy ? 'http://localhost:4174/' : 'http://localhost:4173/',
    deviceScaleFactor: 1,
  },
  webServer: legacy
    ? { command: 'npx vite legacy --port 4174 --strictPort', url: 'http://localhost:4174/', reuseExistingServer: true }
    : { command: 'npx vite preview --port 4173 --strictPort', url: 'http://localhost:4173/', reuseExistingServer: true },
});
