import { beforeEach, describe, expect, it } from 'vitest'
import { DEFAULT_VIEWERS, loadViewers, saveViewers, VIEWERS_KEY } from './viewer-store'

describe('viewer store', () => {
  beforeEach(() => localStorage.clear())

  it('gives the default viewers when nothing is saved', () => {
    expect(loadViewers()).toEqual(DEFAULT_VIEWERS)
  })

  it('round-trips the list and its order', () => {
    saveViewers(['spectral-phase', 'waveform-2d'])
    expect(loadViewers()).toEqual(['spectral-phase', 'waveform-2d'])
  })

  it('keeps an empty list', () => {
    saveViewers([])
    expect(loadViewers()).toEqual([])
  })

  it('drops unknown kinds and repeats', () => {
    localStorage.setItem(VIEWERS_KEY, JSON.stringify(['waveform-2d', 'scope', 'waveform-2d', 3]))
    expect(loadViewers()).toEqual(['waveform-2d'])
  })

  it('falls back to the default on a value that is not a list', () => {
    localStorage.setItem(VIEWERS_KEY, '{"a":1}')
    expect(loadViewers()).toEqual(DEFAULT_VIEWERS)
    localStorage.setItem(VIEWERS_KEY, 'not json')
    expect(loadViewers()).toEqual(DEFAULT_VIEWERS)
  })
})
