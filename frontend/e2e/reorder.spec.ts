import { expect, type Page, test } from '@playwright/test'

// Spelled out rather than imported, like the other storage keys in these tests.
const WORKING_STATE_KEY = 'formulaLab.formulas.v2'

const CHAIN = [
  { type: 'wave', src: 'tanh(in*3)', isMuted: false },
  { type: 'spectrum', src: 'in/q', isMuted: false },
  { type: 'phase', src: '.005*p^2', isMuted: false },
]

test.beforeEach(async ({ page }) => {
  await page.addInitScript(
    ([key, chain]) =>
      localStorage.setItem(key, JSON.stringify({ formatVersion: 1, base: 'q==1', chain })),
    [WORKING_STATE_KEY, CHAIN] as const,
  )
  await page.goto('./')
  await expect(page.getByTestId('chain-row')).toHaveCount(3)
})

const order = (page: Page) =>
  page.getByTestId('chain-row').evaluateAll((rows) => rows.map((r) => r.getAttribute('data-space')))
const savedSources = (page: Page) =>
  page.evaluate(
    (key) =>
      (JSON.parse(localStorage.getItem(key) ?? '{}').chain as { src: string }[]).map((s) => s.src),
    WORKING_STATE_KEY,
  )

async function dragFirstRowToLast(page: Page) {
  const handle = page.getByTestId('drag-handle').first()
  const target = page.getByTestId('chain-row').nth(2)
  const from = await handle.boundingBox()
  const to = await target.boundingBox()
  if (!from || !to) throw new Error('rows are not laid out')
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2)
  await page.mouse.down()
  // Small steps, so the sensor sees a drag rather than a click.
  await page.mouse.move(to.x + 20, to.y + to.height * 0.75, { steps: 20 })
  await page.mouse.up()
}

test('a stage dragged with the pointer moves to where it is dropped', async ({ page }) => {
  await dragFirstRowToLast(page)

  await expect.poll(() => order(page)).toEqual(['spectrum', 'phase', 'wave'])
  // The formula travels with its row.
  expect(await savedSources(page)).toEqual(['in/q', '.005*p^2', 'tanh(in*3)'])
  // dnd-kit reads out the stage and its place, not the internal id.
  await expect(page.getByText('Dropped at Wave stage, position 3 of 3.')).toBeAttached()
})

test('the formula travels with its row when the dragged row is the open one', async ({ page }) => {
  // open the first stage's editor
  await page.getByTestId('chain-row').first().locator('textarea').focus()
  await dragFirstRowToLast(page)

  await expect.poll(() => order(page)).toEqual(['spectrum', 'phase', 'wave'])
  expect(await savedSources(page)).toEqual(['in/q', '.005*p^2', 'tanh(in*3)'])
  await expect(page.getByTestId('chain-row').nth(2).locator('textarea')).toHaveValue('tanh(in*3)')
})

test('removing a middle stage leaves the other formulas in place', async ({ page }) => {
  await page.getByTestId('stage-delete').nth(1).click()

  await expect.poll(() => order(page)).toEqual(['wave', 'phase'])
  expect(await savedSources(page)).toEqual(['tanh(in*3)', '.005*p^2'])
  await expect(page.getByTestId('chain-row').nth(1).locator('textarea')).toHaveValue('.005*p^2')
})

test('a stage moves down with Space, ArrowDown, Space on its grip', async ({ page }) => {
  const status = page.getByTestId('reorder-status')
  await page.getByTestId('drag-handle').first().focus()

  await page.keyboard.press('Space') // pick up
  // The announcements name the stage and its place, not an internal id.
  await expect(status).toHaveText('Picked up Wave stage, position 1 of 3.')
  await page.keyboard.press('ArrowDown')
  await expect(status).toHaveText('Moved to Wave stage, position 2 of 3.')
  await page.keyboard.press('Space') // drop
  await expect(status).toHaveText('Dropped at Wave stage, position 2 of 3.')

  expect(await order(page)).toEqual(['spectrum', 'wave', 'phase'])
})

test('Escape puts a stage picked up from the keyboard back where it was', async ({ page }) => {
  const status = page.getByTestId('reorder-status')
  await page.getByTestId('drag-handle').first().focus()

  await page.keyboard.press('Enter')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('ArrowDown')
  await expect(status).toHaveText('Moved to Wave stage, position 3 of 3.')
  await page.keyboard.press('Escape')
  await expect(status).toHaveText('Reorder cancelled. Back to Wave stage, position 1 of 3.')

  expect(await order(page)).toEqual(['wave', 'spectrum', 'phase'])
})
