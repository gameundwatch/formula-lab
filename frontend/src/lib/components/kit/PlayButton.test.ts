import { fireEvent, render } from '@testing-library/svelte'
import { describe, expect, it, vi } from 'vitest'
import PlayButton from './PlayButton.svelte'

describe('PlayButton', () => {
  it('is named Play while stopped and Stop while playing', () => {
    const { getByRole, rerender } = render(PlayButton, { isPlaying: false, onclick: () => {} })
    expect(getByRole('button', { name: 'Play' }).getAttribute('title')).toBe('Play')
    rerender({ isPlaying: true, onclick: () => {} })
    expect(
      getByRole('button', { name: 'Stop' }).querySelector('svg')?.getAttribute('class'),
    ).toContain('lucide-square')
  })

  it('passes extra attributes through and calls onclick', async () => {
    const onclick = vi.fn()
    const { getByTestId } = render(PlayButton, { isPlaying: false, onclick, 'data-testid': 'play' })
    await fireEvent.click(getByTestId('play'))
    expect(onclick).toHaveBeenCalledOnce()
  })
})
