import { expect, type Page, test } from '@playwright/test'

// Visual regression: each built-in theme's main screens, compared with baselines taken
// on Linux, the same as CI. Text is drawn differently on each OS, so a baseline only
// holds for the platform it was taken on; elsewhere these are skipped. On a Mac, run
// them with `pnpm test:visual` and take new baselines with `pnpm test:visual:update`
// (both run Playwright's Linux image in Docker).
test.skip(process.platform !== 'linux', 'baselines are taken on Linux (see the file comment)')

const THEMES = ['default', 'manuscript', 'skeuo', 'brutal'] as const
// Spelled out rather than imported, like the other storage keys in these tests.
const THEME_STORE_KEY = 'formulaLab.theme.v1'
const WORKING_STATE_KEY = 'formulaLab.formulas.v2'

const CHAIN = [
  { type: 'wave', src: 'tanh(in*3)', isMuted: false },
  { type: 'spectrum', src: 'in/q', isMuted: true },
  { type: 'phase', src: '.005*p^2', isMuted: false },
]

async function open(page: Page, theme: string, chain = false) {
  await page.setViewportSize({ width: 1400, height: 1000 })
  await page.addInitScript(
    ([themeKey, themeId, stateKey, stages]) => {
      localStorage.setItem(themeKey, themeId)
      if (stages)
        localStorage.setItem(
          stateKey,
          JSON.stringify({ formatVersion: 1, base: '(q==1)+(q==2)*.7', chain: stages }),
        )
    },
    [THEME_STORE_KEY, theme, WORKING_STATE_KEY, chain ? CHAIN : null] as const,
  )
  await page.goto('./')
  await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
  await page.evaluate(() => document.fonts.ready)
  // let the canvas views draw once more with the loaded fonts
  await page.evaluate(
    () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
  )
  await page.mouse.move(0, 0)
}

for (const theme of THEMES) {
  test.describe(theme, () => {
    test('home', async ({ page }) => {
      await open(page, theme)
      await expect(page).toHaveScreenshot(`${theme}-home.png`, { fullPage: true })
    })

    test('chain', async ({ page }) => {
      await open(page, theme, true)
      await expect(page.locator('.signal-card')).toHaveScreenshot(`${theme}-chain.png`)
    })

    test('snippets', async ({ page }) => {
      await open(page, theme)
      await page.locator('#snippetsBtn').click()
      await expect(page.getByRole('dialog')).toBeVisible()
      await expect(page).toHaveScreenshot(`${theme}-snippets.png`)
    })
  })
}
