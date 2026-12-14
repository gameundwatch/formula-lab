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

  it('writes built-in and user themes the same way, from their spec', () => {
    applyTheme('custom:1', [ocean])
    expect(root.dataset.theme).toBe('custom')
    expect(root.style.getPropertyValue('--bg')).toBe(ocean.colors.background)
    applyTheme('manuscript', [ocean])
    expect(root.dataset.theme).toBe('manuscript')
    // ocean was made from the Manuscript base, so the two give the same variables.
    expect(root.style.getPropertyValue('--bg')).toBe(THEME_BASES.manuscript.colors.background)
    for (const [k, v] of Object.entries(deriveThemeVars(ocean))) {
      expect(root.style.getPropertyValue(k)).toBe(v)
    }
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

  it('keeps the meaning hues and takes only their tone from the theme', () => {
    const vivid = deriveThemeVars({ ...ocean, tone: { lightness: 0.84, chroma: 0.15 } })
    const muted = deriveThemeVars({ ...ocean, tone: { lightness: 0.42, chroma: 0.11 } })
    for (const k of ['--sp-wave', '--syn-op', '--syn-const', '--syn-fn', '--error']) {
      expect(vivid[k]).not.toBe(muted[k])
    }
    // Wave stays green, Spectrum orange: the larger channel is the same either way.
    const green = (hex: string) => parseInt(hex.slice(3, 5), 16) > parseInt(hex.slice(1, 3), 16)
    expect(green(vivid['--sp-wave'])).toBe(true)
    expect(green(muted['--sp-wave'])).toBe(true)
    expect(green(muted['--sp-spectrum'])).toBe(false)
  })

  it('gives the default theme its operator yellow and function blue', () => {
    const d = deriveThemeVars({ name: 'Default', ...THEME_BASES.default })
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(d['--syn-op'].slice(i, i + 2), 16))
    expect(r > b && g > b).toBe(true)
    const [fr, , fb] = [1, 3, 5].map((i) => parseInt(d['--syn-fn'].slice(i, i + 2), 16))
    expect(fb > fr).toBe(true)
  })

  it('decorates with the picked secondary and keeps shared for y, z and in only', () => {
    const v = deriveThemeVars({ ...ocean, colors: { ...ocean.colors, secondary: '#ff00aa' } })
    expect(v['--info']).toBe('#ff00aa')
    expect(v['--wave-to']).toBe('#ff00aa')
    expect(v['--title-grad']).toContain('#ff00aa')
    // the shared space colour does not follow the secondary
    expect(v['--sp-shared']).toBe(deriveThemeVars(ocean)['--sp-shared'])
  })

  it('outlines filled buttons only when the theme says so', () => {
    expect(deriveThemeVars({ ...ocean, outline: false })['--filled-line']).toBe('transparent')
    expect(deriveThemeVars({ ...ocean, outline: true })['--filled-line']).toBe(ocean.colors.line)
  })

  it('draws every shadow in the shadow colour', () => {
    const hard = deriveThemeVars({ ...ocean, shadow: 'hard', shadowColor: '#ff3ea5' })
    expect(hard['--shadow-panel']).toBe('4px 4px 0 0 #ff3ea5')
    const soft = deriveThemeVars({ ...ocean, shadow: 'soft', shadowColor: '#112233' })
    expect(soft['--shadow-menu']).toBe('0 6px 18px #11223333')
  })
})
