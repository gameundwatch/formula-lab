import { expect, type Page, test } from '@playwright/test'

// Spelled out rather than imported from the data layer, on purpose: changing the
// storage key strands the work of everyone who already has one, so this test is
// meant to fail when it moves.
const FORMULA_STORE_KEY = 'formulaLab.formulas.v2'

const PRESET = {
  format: 'formula-lab.preset',
  formatVersion: 1,
  name: 'e2e-import',
  base: 'sin(2*pi*x)',
  chain: [{ type: 'wave', src: 'in*0.5', isMuted: false }],
}

const MALFORMED = [
  '{ not json at all',
  '',
  '[]',
  '{"format":"someone-elses-tool","tracks":[1,2,3]}',
  '{"base":123,"chain":"nope"}',
]

function importJson(page: Page, text: string) {
  return page.getByTestId('import-preset').setInputFiles({
    name: 'e2e.formula.json',
    mimeType: 'application/json',
    buffer: Buffer.from(text),
  })
}

function stored(page: Page) {
  return page.evaluate((key) => localStorage.getItem(key), FORMULA_STORE_KEY)
}

test('an imported preset survives a reload', async ({ page }) => {
  await page.goto('./')
  await importJson(page, JSON.stringify(PRESET))

  await expect.poll(() => stored(page)).toContain(PRESET.base)
  const persisted = await stored(page)

  await page.reload()
  await expect(page.locator('textarea').first()).toHaveValue(/sin/)
  await expect(page.locator('textarea')).toHaveCount(1 + PRESET.chain.length)
  expect(await stored(page)).toBe(persisted)
})

test('malformed preset files leave the working state untouched', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))

  await page.goto('./')
  // Persist something first: asserting "still null" would also pass with a file
  // input that no longer does anything. Editing the base is what saves.
  const editor = page.locator('textarea').first()
  await editor.focus()
  await editor.press('End')
  await editor.pressSequentially(' ')
  await expect.poll(() => stored(page)).not.toBeNull()
  const base = await editor.inputValue()
  const persisted = await stored(page)

  for (const text of MALFORMED) {
    await importJson(page, text)
    expect(await stored(page)).toBe(persisted)
  }

  await expect(page.locator('textarea').first()).toHaveValue(base)
  expect(errors).toEqual([])
})
