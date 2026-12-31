import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 240_000,
  // GitHub's runners draw 3D in software, often several seconds a frame: there every check may wait three
  // times as long. What is checked stays the same; only how long a slow machine may take to show it.
  expect: { timeout: (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.CI ? 15_000 : 5_000 },
  use: {
    baseURL: 'http://127.0.0.1:4173',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'node node_modules/vite/bin/vite.js preview --configLoader runner --host 127.0.0.1 --port 4173',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: true,
  },
  projects: [{
    name: 'chromium',
    use: {
      ...devices['Desktop Chrome'],
      // Optional: point at a locally installed Chromium (e.g. CI images without Playwright's download).
      launchOptions: (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.PW_CHROMIUM ? { executablePath: (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.PW_CHROMIUM, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] } : undefined,
    },
  }],
});
