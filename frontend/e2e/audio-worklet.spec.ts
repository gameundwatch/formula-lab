import { expect, test } from '@playwright/test'

declare global {
  interface Window {
    __audioContexts: AudioContext[]
    __workletNodes: number
  }
}

test('Play loads the worklet and the AudioContext reaches running', async ({ page, baseURL }) => {
  // Same-origin only: the page pulls fonts and Font Awesome from CDNs, and their
  // failures are not this app's.
  const origin = new URL(baseURL as string).origin
  const failedResponses: string[] = []
  const consoleErrors: string[] = []
  page.on('response', (r) => {
    if (r.url().startsWith(origin) && !r.ok()) failedResponses.push(`${r.status()} ${r.url()}`)
  })
  page.on('console', (m) => {
    if (m.type() === 'error' && m.location().url.startsWith(origin)) consoleErrors.push(m.text())
  })
  page.on('pageerror', (e) => consoleErrors.push(e.message))

  // The player keeps its AudioContext and node private, so the only way to see
  // them is to count constructions from inside the page.
  await page.addInitScript(() => {
    const Ctor = window.AudioContext
    window.__audioContexts = []
    window.AudioContext = class extends Ctor {
      constructor(...args: ConstructorParameters<typeof Ctor>) {
        super(...args)
        window.__audioContexts.push(this)
      }
    }
    const NodeCtor = window.AudioWorkletNode
    window.__workletNodes = 0
    window.AudioWorkletNode = class extends NodeCtor {
      constructor(...args: ConstructorParameters<typeof NodeCtor>) {
        super(...args)
        window.__workletNodes++
      }
    }
  })

  await page.goto('./')
  const play = page.getByTestId('play')
  // A real click, and no --autoplay-policy=no-user-gesture-required: unlocking
  // inside the gesture is the very thing ISSUE-002 fails at.
  await play.click()

  await expect(play).toHaveAttribute('aria-label', 'Stop')
  // The load-failure net. `vite preview` answers an unknown path with index.html
  // and a 200 (SPA fallback), so a wrong worklet URL never shows up as a failed
  // response — but `addModule` still rejects, `attach()` never runs, and the
  // count stays 0.
  await expect.poll(() => page.evaluate(() => window.__workletNodes)).toBe(1)
  await expect
    .poll(() => page.evaluate(() => window.__audioContexts.map((ac) => ac.state)))
    .toContain('running')

  expect(failedResponses).toEqual([])
  expect(consoleErrors).toEqual([])
})
