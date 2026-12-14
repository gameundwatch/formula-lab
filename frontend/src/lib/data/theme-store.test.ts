import { beforeEach, describe, expect, it } from 'vitest'
import { loadTheme, saveTheme, THEME_STORE_KEY, THEMES } from './theme-store'

describe('theme store', () => {
  beforeEach(() => localStorage.clear())

  it('falls back to the default theme when nothing is saved', () => {
    expect(loadTheme()).toBe('default')
  })

  it('round-trips a saved theme', () => {
    saveTheme('brutal')
    expect(localStorage.getItem(THEME_STORE_KEY)).toBe('brutal')
    expect(loadTheme()).toBe('brutal')
  })

  it('ignores an unknown id', () => {
    localStorage.setItem(THEME_STORE_KEY, 'neon')
    expect(loadTheme()).toBe('default')
  })

  it('offers at least one light theme', () => {
    expect(THEMES.some((t) => t.scheme === 'light')).toBe(true)
  })
})
