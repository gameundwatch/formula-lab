import { afterEach, describe, expect, it } from 'vitest'
import { THEME_BASES } from '$lib/services/theme'
import type { CustomTheme } from '$lib/types'
import { applyTheme, deriveThemeVars } from './theme'

const root = document.documentElement
const ocean: CustomTheme = { id: 'custom:1', name: 'Ocean', ...THEME_BASES.manuscript }

describe('applyTheme', () => {
  afterEach(() => {
    delete root.dataset.theme
    root.removeAttribute('style')
  })

  it('marks <html> with the id and never adds .dark', () => {
    applyTheme('skeuo')
    expect(root.dataset.theme).toBe('skeuo')
    expect(root.classList.contains('dark')).toBe(false)
  })

  it('never sets color-scheme, so the browser parts do not switch either', () => {
    applyTheme('custom:1', [ocean])
    expect(root.style.getPropertyValue('color-scheme')).toBe('')
  })

  it('writes a user theme inline and clears it again for a built-in', () => {
    applyTheme('custom:1', [ocean])
    expect(root.dataset.theme).toBe('custom')
    expect(root.style.getPropertyValue('--bg')).toBe(ocean.colors.background)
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
  })

  it('puts white or black text on the primary colour, or picks one when auto', () => {
    expect(deriveThemeVars({ ...ocean, onPrimary: 'white' })['--primary-foreground']).toBe(
      '#ffffff',
    )
    expect(deriveThemeVars({ ...ocean, onPrimary: 'black' })['--primary-foreground']).toBe(
      '#000000',
    )
    // Manuscript's primary is a dark blue, so auto reads white on it.
    expect(deriveThemeVars({ ...ocean, onPrimary: 'auto' })['--primary-foreground']).toBe('#ffffff')
  })

  it('keeps the space hues and takes only their tone from the theme', () => {
    const vivid = deriveThemeVars({ ...ocean, spaceTone: { lightness: 0.84, chroma: 0.15 } })
    const muted = deriveThemeVars({ ...ocean, spaceTone: { lightness: 0.42, chroma: 0.11 } })
    expect(vivid['--sp-wave']).not.toBe(muted['--sp-wave'])
    expect(vivid['--sp-l']).toBe('0.84')
    expect(muted['--sp-c']).toBe('0.11')
    // Wave stays green, Spectrum orange: the larger channel is the same either way.
    const green = (hex: string) => parseInt(hex.slice(3, 5), 16) > parseInt(hex.slice(1, 3), 16)
    expect(green(vivid['--sp-wave'])).toBe(true)
    expect(green(muted['--sp-wave'])).toBe(true)
    expect(green(muted['--sp-spectrum'])).toBe(false)
  })

  it('draws every shadow in the shadow colour', () => {
    const hard = deriveThemeVars({ ...ocean, shadow: 'hard', shadowColor: '#ff3ea5' })
    expect(hard['--shadow-panel']).toBe('4px 4px 0 0 #ff3ea5')
    const soft = deriveThemeVars({ ...ocean, shadow: 'soft', shadowColor: '#112233' })
    expect(soft['--shadow-menu']).toBe('0 6px 18px #11223333')
  })
})
