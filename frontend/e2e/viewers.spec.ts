import { expect, type Page, test } from '@playwright/test'

// Spelled out rather than imported from the data layer, like the other storage keys
// in these tests: moving the key strands every user's layout.
const VIEWERS_KEY = 'formulaLab.viewers.v1'

const shown = (page: Page) =>
  page.locator('[data-viewer]').evaluateAll((els) => els.map((e) => e.getAttribute('data-viewer')))

test('a viewer is removed and added back, and the list survives a reload', async ({ page }) => {
  await page.goto('./')
  await expect
    .poll(() => shown(page))
    .toEqual(['waveform-2d', 'spectral-amp', 'waveform-3d', 'spectral-phase'])
  // every kind is shown, so there is nothing to add
  await expect(page.getByRole('button', { name: 'Viewer', exact: true })).toHaveCount(0)

  await page.getByRole('button', { name: 'Remove 3D Waveform' }).click()
  await expect.poll(() => shown(page)).toEqual(['waveform-2d', 'spectral-amp', 'spectral-phase'])

  await page.getByRole('button', { name: 'Viewer', exact: true }).click()
  const menu = page.getByRole('menu', { name: 'Add a viewer' })
  await expect(menu.getByRole('menuitem')).toHaveText(['3D Waveform'])
  await menu.getByRole('menuitem', { name: '3D Waveform' }).click()
  await expect(menu).toHaveCount(0)
  // an added viewer goes to the end
  await expect
    .poll(() => shown(page))
    .toEqual(['waveform-2d', 'spectral-amp', 'spectral-phase', 'waveform-3d'])

  await page.getByRole('button', { name: 'Remove 2D Waveform' }).click()
  await page.reload()
  await expect.poll(() => shown(page)).toEqual(['spectral-amp', 'spectral-phase', 'waveform-3d'])
  expect(await page.evaluate((k) => localStorage.getItem(k), VIEWERS_KEY)).toBe(
    '["spectral-amp","spectral-phase","waveform-3d"]',
  )
})

test('the menu closes on Escape', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('button', { name: 'Remove Spectral Phase' }).click()
  await page.getByRole('button', { name: 'Viewer', exact: true }).click()
  await expect(page.getByRole('menu')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('menu')).toHaveCount(0)
})

test('the two harmonic viewers share Zoom and the chord legend', async ({ page }) => {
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
