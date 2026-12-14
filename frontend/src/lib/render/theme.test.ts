import { afterEach, describe, expect, it } from 'vitest'
import { applyTheme } from './theme'

describe('applyTheme', () => {
  afterEach(() => {
    delete document.documentElement.dataset.theme
    document.documentElement.classList.remove('dark')
  })

  it('marks <html> with the id and adds .dark for a dark theme', () => {
    applyTheme('skeuo')
    expect(document.documentElement.dataset.theme).toBe('skeuo')
    expect(document.documentElement.classList.contains('dark')).toBe(true)
  })

  it('removes .dark for a light theme', () => {
    document.documentElement.classList.add('dark')
    applyTheme('manuscript')
    expect(document.documentElement.dataset.theme).toBe('manuscript')
    expect(document.documentElement.classList.contains('dark')).toBe(false)
  })
})
