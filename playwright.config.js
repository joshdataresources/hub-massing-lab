import { defineConfig } from '@playwright/test';

// TARGET=original runs against reference/original.html, the default runs against the built single file.
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  expect: { timeout: 15_000, toHaveScreenshot: { maxDiffPixelRatio: 0.01, animations: 'disabled' } },
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  snapshotPathTemplate: '{testDir}/__screenshots__/{testFilePath}/{arg}{ext}',
  use: {
    baseURL: 'http://127.0.0.1:4179',
    viewport: { width: 1440, height: 800 },
    deviceScaleFactor: 1,
    // holds the wave background still so screenshots repeat
    reducedMotion: 'reduce',
    launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] },
  },
  webServer: { command: 'node tests/serve.mjs', url: 'http://127.0.0.1:4179/package.json', reuseExistingServer: true },
});
