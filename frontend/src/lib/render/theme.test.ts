import { afterEach, describe, expect, it } from 'vitest'
import { THEME_BASES } from '$lib/services/theme'
import type { CustomTheme } from '$lib/types'
import { applyTheme, deriveThemeVars } from './theme'

const root = document.documentElement
const ocean: CustomTheme = { id: 'custom:1', name: 'Ocean', ...THEME_BASES.manuscript }

describe('applyTheme', () => {
  afterEach(() => {
    delete root.dataset.theme
    root.classList.remove('dark')
    root.removeAttribute('style')
  })

  it('marks <html> with the id and adds .dark for a dark theme', () => {
    applyTheme('skeuo')
    expect(root.dataset.theme).toBe('skeuo')
    expect(root.classList.contains('dark')).toBe(true)
  })

  it('removes .dark for a light theme', () => {
    root.classList.add('dark')
    applyTheme('manuscript')
    expect(root.dataset.theme).toBe('manuscript')
    expect(root.classList.contains('dark')).toBe(false)
  })

  it('writes a user theme inline and clears it again for a built-in', () => {
    applyTheme('custom:1', [ocean])
    expect(root.dataset.theme).toBe('custom')
    expect(root.style.getPropertyValue('--bg')).toBe(ocean.colors.background)
    expect(root.classList.contains('dark')).toBe(false)
    applyTheme('default', [ocean])
    expect(root.dataset.theme).toBe('default')
    expect(root.style.getPropertyValue('--bg')).toBe('')
  })

  it('falls back to the default for a user theme that is gone', () => {
    applyTheme('custom:9', [ocean])
    expect(root.dataset.theme).toBe('default')
  })
})

describe('deriveThemeVars', () => {
  const vars = deriveThemeVars(ocean)

  it('sets every variable a built-in theme block sets', () => {
    for (const k of [
      '--bg',
      '--inset',
      '--syn-fn',
      '--canvas-grid',
      '--wave-from',
      '--frame-fade',
      '--radius',
    ]) {
      expect(vars[k]).toBeTruthy()
    }
  })

  it('carries the picked colours and texture through', () => {
    expect(vars['--vio']).toBe(ocean.colors.primary)
    expect(vars['--pink']).toBe(ocean.colors.accent)
    expect(vars['--radius']).toBe(`${ocean.radius}px`)
    expect(vars['--line-width']).toBe(`${ocean.lineWidth}px`)
    expect(vars['color-scheme']).toBe('light')
  })

  it('draws hard shadows in the text colour', () => {
    const hard = deriveThemeVars({ ...ocean, shadow: 'hard' })
    expect(hard['--shadow-panel']).toBe(`4px 4px 0 0 ${ocean.colors.text}`)
  })
})
