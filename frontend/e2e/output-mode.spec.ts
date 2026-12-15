import { expect, test } from '@playwright/test'

// v0.9.0 §6: each formula, the Base and the final Out carry Raw / Clamp / Norm, and the
// choice survives a reload.
test('an output mode chosen on a stage and on Out is kept after a reload', async ({ page }) => {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('seeded')) {
      sessionStorage.setItem('seeded', '1')
      localStorage.setItem(
        'formulaLab.formulas.v2',
        JSON.stringify({
          formatVersion: 1,
          base: 'sin(pi*x)',
          chain: [{ type: 'wave', src: 'in*3', isMuted: false }],
        }),
      )
    }
  })
  await page.goto('./')
  const stage = page.getByTestId('stage-output')
  const out = page.getByTestId('out-output')
  await expect(stage.getByRole('button', { name: 'Norm' })).toHaveAttribute('aria-pressed', 'true')
  await expect(out.getByRole('button', { name: 'Norm' })).toHaveAttribute('aria-pressed', 'true')

  await stage.getByRole('button', { name: 'Clamp' }).click()
  await expect(out.getByRole('button', { name: 'Raw' })).toHaveCount(0) // Out offers Clamp and Norm only
  await out.getByRole('button', { name: 'Clamp' }).click()
  await page.reload()
  await expect(
    page.getByTestId('stage-output').getByRole('button', { name: 'Clamp' }),
  ).toHaveAttribute('aria-pressed', 'true')
  await expect(
    page.getByTestId('out-output').getByRole('button', { name: 'Clamp' }),
  ).toHaveAttribute('aria-pressed', 'true')
})
