import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'

// Spelled out rather than imported, on purpose: changing the key forgets every
// user's chosen theme, so this test is meant to fail when it moves.
const THEME_STORE_KEY = 'formulaLab.theme.v1'

test('a chosen theme is applied to <html> and survives a reload', async ({ page }) => {
  await page.goto('./')
  const html = page.locator('html')
  // Colours never switch on light or dark, so nothing puts .dark on the page.
  await expect(html).not.toHaveClass(/\bdark\b/)
  await expect(html).toHaveAttribute('data-theme', 'default')

  await page.getByTestId('theme-select').click()
  await page.getByTestId('theme-option').filter({ hasText: 'Brutal' }).click()

  await expect(html).toHaveAttribute('data-theme', 'brutal')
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
      await context.addInitScript(([k, v]) => localStorage.setItem(k, v), [THEME_STORE_KEY, theme])
      const page = await context.newPage()
      await page.goto('./')
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
      // The fonts are served with the app; wait until they are in so both shots use them.
      await page.evaluate(() => document.fonts.ready)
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
  await page.addInitScript((key) => localStorage.setItem(key, '["waveform-2d"]'), VIEWERS_KEY)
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
  const inset = await page.evaluate(() => {
    const hex = getComputedStyle(document.documentElement).getPropertyValue('--inset').trim()
    return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  })
  expect(corner).toEqual(inset) // the default theme's well colour, not the light one
})

// Spelled out rather than imported, for the same reason as THEME_STORE_KEY.
const VIEWERS_KEY = 'formulaLab.viewers.v1'
const CUSTOM_THEMES_KEY = 'formulaLab.customThemes.v1'

test('a user theme is made in the panel, saved, and comes back after a reload', async ({
  page,
}) => {
  await page.goto('./')
  await page.getByTestId('theme-select').click()
  await page.getByTestId('theme-create').click()

  const panel = page.getByTestId('theme-editor')
  await expect(panel).toBeVisible()
  await page.getByTestId('theme-name').fill('Ocean')
  await page.getByTestId('theme-color-primary').fill('#00c2a8')
  // The draft is on the page while the panel is open.
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'custom')

  await page.getByTestId('theme-save').click()
  await expect(panel).toBeHidden()
  const saved = await page.evaluate(
    (k) => JSON.parse(localStorage.getItem(k) ?? '[]'),
    CUSTOM_THEMES_KEY,
  )
  expect(saved).toHaveLength(1)
  expect(saved[0]).toMatchObject({ id: 'custom:1', name: 'Ocean', colors: { primary: '#00c2a8' } })

  await page.reload()
  await expect(page.getByTestId('theme-select')).toContainText('Ocean')
  const primary = await page.evaluate(() =>
    getComputedStyle(document.documentElement).getPropertyValue('--vio').trim(),
  )
  expect(primary).toBe('#00c2a8')
})

test('Cancel puts the previous theme back', async ({ page }) => {
  await page.goto('./')
  await page.getByTestId('theme-select').click()
  await page.getByTestId('theme-create').click()
  await page.getByTestId('theme-color-background').fill('#ffffff')
  await page.getByTestId('theme-editor').getByRole('button', { name: 'Cancel' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'default')
  // the default theme's background again, not the draft's white
  expect(await page.evaluate(() => document.documentElement.style.getPropertyValue('--bg'))).toBe(
    '#0f0e16',
  )
})

test('a theme exported from the panel imports back as a new user theme', async ({ page }) => {
  test.skip(
    test.info().project.name !== 'chromium',
    'blob downloads are unreliable in Playwright WebKit',
  )
  await page.goto('./')
  await page.getByTestId('theme-select').click()
  await page.getByTestId('theme-create').click()
  await page.getByTestId('theme-name').fill('Ocean')
  await page.getByTestId('theme-color-accent').fill('#ffb000')

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByTestId('theme-export').click(),
  ])
  expect(download.suggestedFilename()).toBe('Ocean.formula-theme.json')
  const text = await readFile((await download.path()) as string, 'utf8')
  expect(JSON.parse(text)).toMatchObject({ format: 'formula-lab.theme', version: 1 })
  await page.getByTestId('theme-editor').getByRole('button', { name: 'Cancel' }).click()

  await page.getByTestId('theme-import-file').setInputFiles({
    name: 'Ocean.formula-theme.json',
    mimeType: 'application/json',
    buffer: Buffer.from(text),
  })
  await expect(page.getByTestId('theme-select')).toContainText('Ocean')
  const accent = await page.evaluate(() =>
    getComputedStyle(document.documentElement).getPropertyValue('--pink').trim(),
  )
  expect(accent).toBe('#ffb000')
})

test('the pencil opens a user theme for editing, and Delete removes it', async ({ page }) => {
  await page.goto('./')
  await page.evaluate(
    ([k, t]) => localStorage.setItem(k, t),
    [
      CUSTOM_THEMES_KEY,
      JSON.stringify([
        {
          id: 'custom:1',
          name: 'Ocean',
          colors: {
            background: '#101820',
            panel: '#18242f',
            line: '#2a3a48',
            text: '#e6f1f5',
            primary: '#00c2a8',
            accent: '#ffb000',
            secondary: '#4cc9f0',
          },
          tone: { lightness: 0.84, chroma: 0.15 },
          radius: 10,
          lineWidth: 1,
          shadow: 'none',
          outline: false,
          shadowColor: '#000000',
          onPrimary: 'auto',
        },
      ]),
    ],
  )
  await page.reload()
  await page.getByTestId('theme-select').click()
  await page.getByTestId('theme-edit').click()
  await expect(page.getByTestId('theme-name')).toHaveValue('Ocean')

  await page.getByTestId('theme-delete').click()
  await expect(page.getByTestId('theme-editor')).toBeHidden()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'default')
  expect(await page.evaluate((k) => localStorage.getItem(k), CUSTOM_THEMES_KEY)).toBe('[]')
})
