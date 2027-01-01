import { expect, type Page, test } from '@playwright/test'

// Spelled out rather than imported from the data layer, like the other storage keys
// in these tests: moving the key strands every user's layout.
const VIEWERS_KEY = 'formulaLab.viewers.v1'

const shown = (page: Page) =>
  page.locator('[data-viewer]').evaluateAll((els) => els.map((e) => e.getAttribute('data-viewer')))

const addButton = (page: Page) => page.getByRole('button', { name: 'Viewer', exact: true })

test('viewers are added and removed, and the list survives a reload', async ({ page }) => {
  await page.goto('./')
  // the default is the 3D Waveform alone
  await expect.poll(() => shown(page)).toEqual(['waveform-3d'])

  await addButton(page).click()
  const menu = page.getByRole('menu', { name: 'Add a viewer' })
  await expect(menu.getByRole('menuitem')).toHaveText([
    '2D Waveform',
    'Spectral Amp',
    'Spectral Phase',
    'Spectral Amp Map',
    'Spectral Phase Map',
    'Waveform Stats',
    'Polar Waveform',
    'Spectral Contour',
    'Spectral Interval',
  ])
  await menu.getByRole('menuitem', { name: 'Spectral Amp', exact: true }).click()
  await expect(menu).toHaveCount(0)
  // an added viewer goes to the end
  await expect.poll(() => shown(page)).toEqual(['waveform-3d', 'spectral-amp'])

  await page.getByRole('button', { name: 'Remove 3D Waveform' }).click()
  await page.reload()
  await expect.poll(() => shown(page)).toEqual(['spectral-amp'])
  expect(await page.evaluate((k) => localStorage.getItem(k), VIEWERS_KEY)).toBe('["spectral-amp"]')
})

test('the + Viewer button goes away once every kind is shown', async ({ page }) => {
  await page.addInitScript(
    (key) =>
      localStorage.setItem(
        key,
        '["waveform-2d","waveform-3d","spectral-amp","spectral-phase","spectral-amp-map"]',
      ),
      localStorage.setItem(
        key,
        '["waveform-2d","waveform-3d","spectral-amp","spectral-phase","spectral-phase-map"]',
      ),
      localStorage.setItem(
        key,
        '["waveform-2d","waveform-3d","spectral-amp","spectral-phase","waveform-stats"]',
      ),
      localStorage.setItem(
        key,
        '["waveform-2d","waveform-3d","spectral-amp","spectral-phase","waveform-polar"]',
      ),
      localStorage.setItem(
        key,
        '["waveform-2d","waveform-3d","spectral-amp","spectral-phase","spectral-contour"]',
      ),
      localStorage.setItem(
        key,
        '["waveform-2d","waveform-3d","spectral-amp","spectral-phase","spectral-interval"]',
      ),
    VIEWERS_KEY,
  )
  await page.goto('./')
  await expect.poll(() => shown(page)).toHaveLength(5)
  await expect(addButton(page)).toHaveCount(0)
})

test('the menu closes on Escape', async ({ page }) => {
  await page.goto('./')
  await addButton(page).click()
  await expect(page.getByRole('menu')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('menu')).toHaveCount(0)
})

test('the two harmonic viewers share Zoom and the chord legend', async ({ page }) => {
  await page.addInitScript(
    (key) => localStorage.setItem(key, '["spectral-amp","spectral-phase"]'),
    VIEWERS_KEY,
  )
  await page.goto('./')
  const ampLegend = page.locator('[data-viewer="spectral-amp"] .legend')
  const phaseLegend = page.locator('[data-viewer="spectral-phase"] .legend')
  const key = (legend: typeof ampLegend) => legend.locator('[data-pc="2"]')
  await expect(key(phaseLegend)).toHaveAttribute('aria-pressed', 'false')
  await key(ampLegend).click()
  await expect(key(phaseLegend)).toHaveAttribute('aria-pressed', 'true')

  await page.locator('#phaseZoom').click()
  await page.getByRole('option', { name: '~256' }).click()
  await expect(page.locator('#zoom')).toHaveText('~256')
})
