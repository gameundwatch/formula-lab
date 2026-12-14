import { fireEvent, render } from '@testing-library/svelte'
import { describe, expect, it, vi } from 'vitest'
import TagChip from './TagChip.svelte'

describe('TagChip', () => {
  it('toggles and reports the next state', async () => {
    const onPressedChange = vi.fn()
    const { getByRole } = render(TagChip, { label: 'filter', pressed: false, onPressedChange })
    const chip = getByRole('button', { name: 'filter' })
    expect(chip.getAttribute('aria-pressed')).toBe('false')
    await fireEvent.click(chip)
    expect(onPressedChange).toHaveBeenCalledWith(true)
  })

  it('is not a button without a handler', () => {
    const { getByText, queryByRole } = render(TagChip, { label: 'motion' })
    expect(getByText('motion')).toBeTruthy()
    expect(queryByRole('button')).toBeNull()
  })
})
