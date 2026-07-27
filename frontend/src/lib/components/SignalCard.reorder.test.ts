import { render } from '@testing-library/svelte'
import { describe, expect, it } from 'vitest'
import { app } from '$lib/state.svelte'
import SignalCard from './SignalCard.svelte'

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
