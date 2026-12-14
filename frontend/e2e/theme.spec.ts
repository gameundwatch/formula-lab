import { expect, test } from '@playwright/test'

// Spelled out rather than imported, on purpose: changing the key forgets every
// user's chosen theme, so this test is meant to fail when it moves.
const THEME_STORE_KEY = 'formulaLab.theme.v1'

test('a chosen theme is applied to <html> and survives a reload', async ({ page }) => {
  await page.goto('./')
  const html = page.locator('html')
  await expect(html).toHaveAttribute('data-theme', 'default')
  await expect(html).toHaveClass(/\bdark\b/)

  await page.getByTestId('theme-select').click()
  await page.getByTestId('theme-option').filter({ hasText: 'Brutal' }).click()

  await expect(html).toHaveAttribute('data-theme', 'brutal')
  await expect(html).not.toHaveClass(/\bdark\b/)
  expect(await page.evaluate((k) => localStorage.getItem(k), THEME_STORE_KEY)).toBe('brutal')

  await page.reload()
  await expect(html).toHaveAttribute('data-theme', 'brutal')
  await expect(page.getByTestId('theme-select')).toContainText('Brutal')
})

// The theme owns light and dark; the browser's preference must not change a pixel.
for (const theme of ['default', 'manuscript']) {
  test(`${theme} looks the same under a light and a dark browser preference`, async ({
    browser,
  }) => {
    const shots: Buffer[] = []
    for (const colorScheme of ['light', 'dark'] as const) {
      const context = await browser.newContext({ colorScheme })
      // The CDN fonts arrive at a different moment in each context and change the text,
      // not the colours; without them both shots use the same fallback font.
      await context.route(/fonts\.(googleapis|gstatic)\.com/, (route) => route.abort())
      await context.addInitScript(([k, v]) => localStorage.setItem(k, v), [THEME_STORE_KEY, theme])
      const page = await context.newPage()
      await page.goto('./')
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
      shots.push(await page.locator('.controls').screenshot({ animations: 'disabled' }))
      await context.close()
    }
    expect(shots[0].equals(shots[1])).toBe(true)
  })
}

// Chromium kept painting a canvas's first CSS background after later switches, so
// the views now paint the well colour themselves. Check what is on screen, not the
// computed style, after going light and back to dark.
test('the views repaint their background when the theme changes back', async ({ page }) => {
  // The waveform has to be on screen already: scrolling to it would repaint it anyway.
  await page.setViewportSize({ width: 1400, height: 1000 })
  await page.goto('./')
  for (const name of ['Brutal', 'Default']) {
    await page.getByTestId('theme-select').click()
    await page.getByTestId('theme-option').filter({ hasText: name }).click()
    await page.keyboard.press('Escape')
  }
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'default')
  const shot = await page.locator('#wave').screenshot()
  const corner = await page.evaluate(async (png) => {
    const img = new Image()
    await new Promise((resolve) => {
      img.onload = resolve
      img.src = `data:image/png;base64,${png}`
    })
    const canvas = new OffscreenCanvas(img.width, img.height)
    const g = canvas.getContext('2d') as OffscreenCanvasRenderingContext2D
    g.drawImage(img, 0, 0)
    return Array.from(g.getImageData(5, 5, 1, 1).data.slice(0, 3))
  }, shot.toString('base64'))
  expect(corner).toEqual([11, 10, 18]) // --inset of the default theme
})
