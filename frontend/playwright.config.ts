import { defineConfig, devices } from '@playwright/test'

const PORT = 4173
// The built app is served under /formula-lab/, and `player.svelte.ts` derives the
// worklet URL from that base. Running against `dev` (base '/') would hide the
// base-dependent failures that only appear on Pages.
const BASE_URL = `http://localhost:${PORT}/formula-lab/`

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : [['list']],
  expect: {
    // Visual regression (e2e/visual.spec.ts): tolerate a few anti-aliased pixels.
    toHaveScreenshot: { maxDiffPixelRatio: 0.002, animations: 'disabled', caret: 'hide' },
  },
  use: {
    baseURL: BASE_URL,
    trace: 'on-first-retry',
  },
  projects: [
    // webkit / firefox are run locally on demand (before a release); CI runs chromium.
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
  ],
  webServer: {
    command: `pnpm build && pnpm preview --port ${PORT}`,
    url: BASE_URL,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
})
