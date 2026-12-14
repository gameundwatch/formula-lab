import WaveformIcon from '@lucide/svelte/icons/audio-waveform'
import { fireEvent, render } from '@testing-library/svelte'
import { describe, expect, it, vi } from 'vitest'
import ExportButton from './ExportButton.svelte'

describe('ExportButton', () => {
  it('is reachable by its name and shows the extension tag', async () => {
    const onclick = vi.fn()
    const { getByRole } = render(ExportButton, {
      ext: 'wav',
      icon: WaveformIcon,
      name: 'Wav',
      onclick,
    })
    const button = getByRole('button', { name: 'Wav' })
    expect(button.textContent).toBe('.wav')
    expect(button.getAttribute('title')).toBe('Export')
    await fireEvent.click(button)
    expect(onclick).toHaveBeenCalledOnce()
  })
})
