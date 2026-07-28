import { render, waitFor } from '@testing-library/svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { app } from '$lib/state.svelte'
import SignalCard from './SignalCard.svelte'

// The DOM surface dnd-kit measures with, none of which jsdom has. Hoisted: it
// builds a ResizeObserver while the module is still being imported.
vi.hoisted(() => {
  const observer = class {
    observe() {}
    unobserve() {}
    disconnect() {}
    takeRecords() {
      return []
    }
  }
  globalThis.ResizeObserver ??= observer as unknown as typeof ResizeObserver
  globalThis.IntersectionObserver ??= observer as unknown as typeof IntersectionObserver
  window.matchMedia ??= ((query: string) => ({
    matches: false,
    media: query,
    addEventListener() {},
    removeEventListener() {},
  })) as unknown as typeof window.matchMedia
  Document.prototype.getAnimations ??= () => []
  Element.prototype.getAnimations ??= () => []
  // dnd-kit awaits `.finished` before tearing the drag feedback clone back down,
  // so it has to resolve or the clone outlives the drop.
  Element.prototype.animate ??= (() => ({
    finished: Promise.resolve(),
    cancel() {},
  })) as unknown as typeof Element.prototype.animate
})

// Regression: dragging a stage must carry its formula with it, not just its badge.

const rowTexts = (el: HTMLElement) =>
  [...el.querySelectorAll('.chain-list .summary-row .struct-ta')].map(
    (t) => (t as HTMLTextAreaElement).value,
  )
const rowBadges = (el: HTMLElement) =>
  [...el.querySelectorAll('.chain-list .summary-row .summary-badge')].map((b) =>
    b.textContent?.trim(),
  )

describe('reordering the chain', () => {
  it('moves the formula together with its badge', async () => {
    app.base = 'q==1'
    app.chain = [
      { type: 'wave', src: 'tanh(in*3)', isMuted: false },
      { type: 'spectrum', src: 'in/q', isMuted: false },
      { type: 'phase', src: '.005*p^2', isMuted: false },
    ]
    app.editTarget = { kind: 'base' }

    const { container } = render(SignalCard)
    expect(rowTexts(container)).toEqual(['tanh(in*3)', 'in/q', '.005*p^2'])

    app.moveStage(0, 2) // drag the first stage to the end
    await Promise.resolve()

    expect(rowBadges(container)).toEqual(['Spectrum', 'Phase', 'Wave'])
    expect(rowTexts(container)).toEqual(['in/q', '.005*p^2', 'tanh(in*3)'])
  })

  it('moves the formula when the dragged row is the open one', async () => {
    app.base = 'q==1'
    app.chain = [
      { type: 'wave', src: 'tanh(in*3)', isMuted: false },
      { type: 'spectrum', src: 'in/q', isMuted: false },
      { type: 'phase', src: '.005*p^2', isMuted: false },
    ]
    app.editTarget = { kind: 'stage', i: 0 } // the dragged row is open

    const { container } = render(SignalCard)
    expect(rowTexts(container)).toEqual(['tanh(in*3)', 'in/q', '.005*p^2'])

    app.moveStage(0, 2)
    await Promise.resolve()

    expect(rowBadges(container)).toEqual(['Spectrum', 'Phase', 'Wave'])
    expect(rowTexts(container)).toEqual(['in/q', '.005*p^2', 'tanh(in*3)'])
  })

  it('leaves the surviving formulas in place when a stage is removed', async () => {
    app.base = 'q==1'
    app.chain = [
      { type: 'wave', src: 'tanh(in*3)', isMuted: false },
      { type: 'spectrum', src: 'in/q', isMuted: false },
      { type: 'phase', src: '.005*p^2', isMuted: false },
    ]
    app.editTarget = { kind: 'stage', i: 0 }

    const { container } = render(SignalCard)
    app.removeStage(1) // removing a middle stage shifts every index below it
    await Promise.resolve()

    expect(rowBadges(container)).toEqual(['Wave', 'Phase'])
    expect(rowTexts(container)).toEqual(['tanh(in*3)', '.005*p^2'])
  })
})

// The keyboard path is the only one jsdom can drive end to end (pointer dragging
// needs real geometry). It runs through the same Sortable wiring as the pointer,
// so it guards grip → dnd-kit → moveStage → re-render — ADR-0005.
const ROW_H = 44
/** Give the chain rows a plausible stack of boxes; jsdom reports every rect as 0. */
function stubRowRects(container: HTMLElement) {
  const original = Element.prototype.getBoundingClientRect
  Element.prototype.getBoundingClientRect = function (this: Element) {
    const rows = [...container.querySelectorAll('.chain-list .summary-row')]
    const i = rows.indexOf(this)
    if (i >= 0) return new DOMRect(0, i * ROW_H, 300, ROW_H)
    // The rows' ancestors need a box too: jsdom reports `overflow` as '' rather
    // than 'visible', so dnd-kit clips every row against them and would end up
    // measuring nothing.
    const clips = rows.length > 0 && this.contains(rows[0])
    return clips ? new DOMRect(0, 0, 300, rows.length * ROW_H) : original.call(this)
  }
  return () => {
    Element.prototype.getBoundingClientRect = original
  }
}
const press = (el: Element, code: string) =>
  el.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true, cancelable: true }))

describe('reordering the chain from the keyboard', () => {
  let restoreRects = () => {}
  afterEach(() => restoreRects())

  it('moves a stage down with Space, ArrowDown, Space', async () => {
    app.base = 'q==1'
    app.chain = [
      { type: 'wave', src: 'tanh(in*3)', isMuted: false },
      { type: 'spectrum', src: 'in/q', isMuted: false },
      { type: 'phase', src: '.005*p^2', isMuted: false },
    ]
    app.editTarget = { kind: 'stage', i: 0 }

    const { container } = render(SignalCard)
    restoreRects = stubRowRects(container)
    const grip = container.querySelector('.chain-list .drag-handle') as HTMLElement

    grip.focus()
    press(grip, 'Space') // pick up
    await waitFor(() => expect(app.editTarget.kind).toBe('none')) // the row closes

    press(grip, 'ArrowDown')
    await waitFor(() => expect(app.chain.map((s) => s.type)).toEqual(['spectrum', 'wave', 'phase']))

    press(grip, 'Space') // drop
    await waitFor(() => expect(rowBadges(container)).toEqual(['Spectrum', 'Wave', 'Phase']))
    expect(rowTexts(container)).toEqual(['in/q', 'tanh(in*3)', '.005*p^2'])
  })
})
