import { fireEvent, render } from '@testing-library/svelte'
import { describe, expect, it, vi } from 'vitest'
import ChordKey from './ChordKey.svelte'

describe('ChordKey', () => {
  it('colours itself from the hue and toggles', async () => {
    const onPressedChange = vi.fn()
    const { getByRole } = render(ChordKey, { name: 'R', hue: 120, pressed: true, onPressedChange })
    const key = getByRole('button', { name: 'R' })
    expect(key.getAttribute('aria-pressed')).toBe('true')
    expect(key.getAttribute('title')).toBe('R')
    expect(key.style.background).toBe('rgb(61, 245, 61)') // hsl(120 90% 60%)
    await fireEvent.click(key)
    expect(onPressedChange).toHaveBeenCalledWith(false)
  })
})
