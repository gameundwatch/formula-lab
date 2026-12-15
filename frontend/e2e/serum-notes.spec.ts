import { expect, test } from '@playwright/test'

// Spelled out rather than imported, like the other storage keys in these tests.
const WORKING_STATE_KEY = 'formulaLab.formulas.v2'

test('a formula Serum would read differently gets a note', async ({ page }) => {
  await page.addInitScript((key) => {
    localStorage.setItem(key, JSON.stringify({ formatVersion: 1, base: 'min(x,z)', chain: [] }))
  }, WORKING_STATE_KEY)
  await page.goto('./')
  await expect(page.getByTestId('serum-notes')).toHaveText(
    'Base: Serum counts "min" as the variable in',
  )
})

test('a formula without y or z gets a note that Serum fills one frame', async ({ page }) => {
  await page.addInitScript((key) => {
    localStorage.setItem(key, JSON.stringify({ formatVersion: 1, base: 'sin(2*pi*x)', chain: [] }))
  }, WORKING_STATE_KEY)
  await page.goto('./')
  await expect(page.getByTestId('serum-notes')).toHaveText(
    'Base: Serum fills only the current frame (it finds no y or z)',
  )
})

test('a formula with = is read, and y= takes the note away', async ({ page }) => {
  await page.addInitScript((key) => {
    localStorage.setItem(
      key,
      JSON.stringify({ formatVersion: 1, base: 'y = sin(2*pi*x)', chain: [] }),
    )
  }, WORKING_STATE_KEY)
  await page.goto('./')
  await expect(page.getByTestId('serum-notes')).toHaveCount(0)
  await expect(page.locator('#err')).toBeEmpty()
})

test('no note when Serum reads the formula the same way', async ({ page }) => {
  await page.goto('./')
  await expect(page.getByTestId('serum-notes')).toHaveCount(0)
})
