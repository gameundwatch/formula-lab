import { readFile } from 'node:fs/promises'
import { expect, type Page, test } from '@playwright/test'

test.skip(
  ({ browserName }) => browserName !== 'chromium',
  'blob downloads are unreliable in Playwright WebKit',
)

// Spelled out rather than imported from the data layer, on purpose: changing the
// storage key strands every snippet a user wrote by hand, so this test is meant
// to fail when it moves.
const SNIP_STORE_KEY = 'formulaLab.userSnippets.v1'

const V1_FILE = {
  format: 'formula-lab.snippets',
  version: 1,
  snippets: [{ label: 'e2e_old', category: 'q-map', insert: '(q-2)', sel: [1, 2] }],
}

const V2_FILE = {
  format: 'formula-lab.snippets',
  version: 2,
  snippets: [{ label: 'e2e_new', insert: 'q*.5', tags: ['filter', 'e2e'] }],
}

function importJson(page: Page, text: string) {
  return page.getByTestId('snippet-import').setInputFiles({
    name: 'e2e.snippets.json',
    mimeType: 'application/json',
    buffer: Buffer.from(text),
  })
}

function stored(page: Page) {
  return page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null'), SNIP_STORE_KEY)
}

async function exportBytes(page: Page): Promise<string> {
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByTestId('snippet-export').click(),
  ])
  expect(download.suggestedFilename()).toBe('formula-lab-snippets.json')
  return (await readFile(await download.path())).toString('utf8')
}

test('snippets survive an import / export / re-import round trip', async ({ page }) => {
  await page.goto('./')
  await page.locator('#snippetsBtn').click()

  await importJson(page, JSON.stringify(V1_FILE))
  await importJson(page, JSON.stringify(V2_FILE))

  await expect(page.locator('.snip-name', { hasText: 'e2e_old' })).toBeVisible()
  await expect(page.locator('.snip-name', { hasText: 'e2e_new' })).toBeVisible()

  const saved = await stored(page)
  const old = saved.find((s: { label: string }) => s.label === 'e2e_old')
  const fresh = saved.find((s: { label: string }) => s.label === 'e2e_new')
  expect(old).toEqual({ label: 'e2e_old', insert: '(q-2)' })
  expect(fresh.tags).toEqual(['filter', 'e2e'])

  const text = await exportBytes(page)
  const json = JSON.parse(text)
  expect(json.version).toBe(2)
  expect(text).not.toContain('category')
  expect(json.snippets.find((s: { label: string }) => s.label === 'e2e_new').tags).toEqual([
    'filter',
    'e2e',
  ])

  await importJson(page, text)
  expect(await stored(page)).toEqual(saved)
  expect(await exportBytes(page)).toBe(text)
})

test('a failed import is shown as an error, a successful one is not', async ({ page }) => {
  await page.goto('./')
  await page.locator('#snippetsBtn').click()
  const note = page.getByTestId('snippet-import-note')

  await importJson(page, 'not json')
  await expect(note).toContainText('Import failed')
  await expect(note).toHaveClass(/\berr\b/)

  await importJson(page, JSON.stringify(V2_FILE))
  await expect(note).toContainText('Import done')
  await expect(note).not.toHaveClass(/\berr\b/)
})

test('a tag chip narrows the list, and Restore defaults asks first', async ({ page }) => {
  await page.goto('./')
  await page.locator('#snippetsBtn').click()

  const rows = page.locator('.snip-row')
  const all = await rows.count()
  expect(all).toBeGreaterThan(1)

  await page.locator('.snip-filter .snip-chip', { hasText: 'osc' }).click()
  const filtered = await rows.count()
  expect(filtered).toBeGreaterThan(0)
  expect(filtered).toBeLessThan(all)

  const defaults = await stored(page)
  await importJson(page, JSON.stringify([{ label: 'tri', insert: 'x' }]))
  await expect.poll(() => stored(page)).not.toEqual(defaults)

  await page.getByTestId('snippet-restore').click()
  await expect(page.getByTestId('snippet-restore-confirm')).toContainText('overwritten')
  expect((await stored(page)).find((s: { label: string }) => s.label === 'tri').insert).toBe('x')

  await page.getByTestId('snippet-restore-apply').click()
  await expect(page.getByTestId('snippet-restore-confirm')).toHaveCount(0)
  await expect.poll(() => stored(page)).toEqual(defaults)
})

test('Shift+Alt+S opens the dictionary with the selection in the add form', async ({ page }) => {
  await page.goto('./')
  const ta = page.locator('textarea').first()
  await ta.click()
  await ta.fill('sin(2*pi*x)')
  // Selecting by offset would have to know whether the open editor reflowed the
  // text; selecting all of it and letting `unformatFormula` fold it back does not.
  await ta.evaluate((el: HTMLTextAreaElement) => el.select())
  await page.keyboard.press('Shift+Alt+S')

  await expect(page.getByTestId('snippet-formula')).toHaveValue('sin(2*pi*x)')
  await page.getByTestId('snippet-name').fill('e2e_sel')
  await page.getByTestId('snippet-tags').fill('E2E, 1nope, has-dash')
  await page.getByTestId('snippet-save').click()

  const saved = await stored(page)
  expect(saved.find((s: { label: string }) => s.label === 'e2e_sel')).toEqual({
    label: 'e2e_sel',
    insert: 'sin(2*pi*x)',
    tags: ['e2e'],
  })
})
