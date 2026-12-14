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
    // The hue comes from the prop; saturation and lightness come from the theme.
    expect(key.getAttribute('style')).toContain('hsl(120 var(--chord-key-on))')
    await fireEvent.click(key)
    expect(onPressedChange).toHaveBeenCalledWith(false)
  })
})
