import { fireEvent, render } from '@testing-library/svelte'
import { describe, expect, it, vi } from 'vitest'
import SpaceBadge from './SpaceBadge.svelte'

describe('SpaceBadge', () => {
  it('only shows the space without onclick', () => {
    const { getByText, queryByRole } = render(SpaceBadge, { space: 'wave', label: 'Base' })
    expect(getByText('Base').className).toContain('text-(--sp-wave)')
    expect(queryByRole('button')).toBeNull()
  })

  it('becomes a button with onclick', async () => {
    const onclick = vi.fn()
    const { getByRole } = render(SpaceBadge, { space: 'phase', label: 'Phase', onclick })
    await fireEvent.click(getByRole('button', { name: 'Phase' }))
    expect(onclick).toHaveBeenCalledOnce()
  })
})
