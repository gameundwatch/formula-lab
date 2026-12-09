import { readFile } from 'node:fs/promises'
import { expect, type Page, test } from '@playwright/test'

const FRAME_LENGTH = 2048
const DEFAULT_FRAME_COUNT = 64

test.skip(
  ({ browserName }) => browserName !== 'chromium',
  'blob downloads are unreliable in Playwright WebKit',
)

async function download(page: Page, testId: string): Promise<{ name: string; bytes: Buffer }> {
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByTestId(testId).click(),
  ])
  return { name: download.suggestedFilename(), bytes: await readFile(await download.path()) }
}

test('exports a Serum wavetable .wav with a clm chunk', async ({ page }) => {
  await page.goto('./')
  const { name, bytes } = await download(page, 'export-wav')

  expect(name).toBe('formulalab-wavetable.wav')
  expect(bytes.subarray(0, 4).toString('ascii')).toBe('RIFF')
  expect(bytes.subarray(8, 12).toString('ascii')).toBe('WAVE')

  const clm = bytes.indexOf('clm ')
  expect(clm).toBeGreaterThan(0)
  const clmText = bytes.subarray(clm + 8, clm + 8 + bytes.readUInt32LE(clm + 4)).toString('ascii')
  expect(clmText).toMatch(/^<!>2048 /)

  const data = bytes.indexOf('data')
  const pcmLength = bytes.readUInt32LE(data + 4)
  expect(pcmLength).toBe(DEFAULT_FRAME_COUNT * FRAME_LENGTH * 2)

  // Sanity, not parity: engines are allowed to differ in the last ULP. NaN
  // reaches the int16 conversion as 0, so "mostly non-zero" is what separates a
  // working engine from one that is badly wrong.
  const pcm = bytes.subarray(data + 8, data + 8 + pcmLength)
  let nonZero = 0
  for (let i = 0; i < pcm.length; i += 2) if (pcm.readInt16LE(i) !== 0) nonZero++
  expect(nonZero).toBeGreaterThan(pcm.length / 4)
})

test('exports a Serum Image .png of 2048x256', async ({ page }) => {
  await page.goto('./')
  const { name, bytes } = await download(page, 'export-png')

  expect(name).toBe('formulalab-wavetable.png')
  expect(bytes.subarray(0, 8)).toEqual(
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  )
  expect(bytes.subarray(12, 16).toString('ascii')).toBe('IHDR')
  expect(bytes.readUInt32BE(16)).toBe(FRAME_LENGTH)
  expect(bytes.readUInt32BE(20)).toBe(256)
})

// v0.7.0 turned both buttons into icons; the accessible name is what still says
// which file each one writes.
test('icon-only export buttons are reachable by role and name', async ({ page }) => {
  await page.goto('./')
  for (const [name, file] of [
    ['Export .wav', 'formulalab-wavetable.wav'],
    ['Export .png', 'formulalab-wavetable.png'],
  ]) {
    const button = page.getByRole('button', { name })
    await expect(button).toBeVisible()
    const [download] = await Promise.all([page.waitForEvent('download'), button.click()])
    expect(download.suggestedFilename()).toBe(file)
  }
})
