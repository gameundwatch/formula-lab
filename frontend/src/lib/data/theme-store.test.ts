import { beforeEach, describe, expect, it } from 'vitest'
import type { CustomTheme } from '$lib/types'
import {
  CUSTOM_THEMES_KEY,
  importTheme,
  loadCustomThemes,
  loadTheme,
  nextCustomThemeId,
  parseThemeSpec,
  saveCustomThemes,
  saveTheme,
  THEME_BASES,
  THEME_STORE_KEY,
  THEMES,
  themeToJson,
} from './theme-store'

const ocean: CustomTheme = { id: 'custom:1', name: 'Ocean', ...THEME_BASES.default }

describe('theme store', () => {
  beforeEach(() => localStorage.clear())

  it('falls back to the default theme when nothing is saved', () => {
    expect(loadTheme()).toBe('default')
  })

  it('round-trips a saved built-in or user theme id', () => {
    saveTheme('brutal')
    expect(localStorage.getItem(THEME_STORE_KEY)).toBe('brutal')
    expect(loadTheme()).toBe('brutal')
    saveTheme('custom:3')
    expect(loadTheme()).toBe('custom:3')
  })

  it('ignores an unknown id', () => {
    localStorage.setItem(THEME_STORE_KEY, 'neon')
    expect(loadTheme()).toBe('default')
  })

  it('offers at least one light theme', () => {
    // light = a background lighter than its text
    const lum = (hex: string) => parseInt(hex.slice(1), 16)
    expect(
      THEMES.some(
        (t) => lum(THEME_BASES[t.id].colors.background) > lum(THEME_BASES[t.id].colors.text),
      ),
    ).toBe(true)
  })

  it('round-trips user themes and drops broken entries', () => {
    saveCustomThemes([ocean])
    expect(loadCustomThemes()).toEqual([ocean])
    localStorage.setItem(
      CUSTOM_THEMES_KEY,
      JSON.stringify([
        ocean,
        { ...ocean, id: 'custom:2', colors: { ...ocean.colors, text: 'red' } },
      ]),
    )
    expect(loadCustomThemes()).toEqual([ocean])
  })

  it('hands out the next free id', () => {
    expect(nextCustomThemeId([])).toBe('custom:1')
    expect(nextCustomThemeId([ocean, { ...ocean, id: 'custom:7' }])).toBe('custom:8')
  })
})

describe('theme files', () => {
  it('exports without the id and imports as a new user theme', () => {
    const json = themeToJson(ocean)
    const o = JSON.parse(json)
    expect(o.format).toBe('formula-lab.theme')
    expect(o.version).toBe(1)
    expect(o.theme.id).toBeUndefined()
    const res = importTheme(json, [ocean])
    expect(res).toEqual({ ok: true, theme: { ...ocean, id: 'custom:2' } })
  })

  it('refuses what is not a valid theme file', () => {
    expect(importTheme('nope', []).ok).toBe(false)
    expect(importTheme(JSON.stringify({ format: 'formula-lab.snippets' }), []).ok).toBe(false)
    const bad = JSON.parse(themeToJson(ocean))
    bad.theme.lineWidth = 5
    expect(importTheme(JSON.stringify(bad), [])).toEqual({
      ok: false,
      msg: 'The theme has a missing or invalid value',
    })
  })

  it('needs a name and in-range texture', () => {
    expect(parseThemeSpec({ ...ocean, name: '  ' })).toBeNull()
    expect(parseThemeSpec({ ...ocean, radius: 99 })).toBeNull()
    expect(parseThemeSpec({ ...ocean, shadow: 'glow' })).toBeNull()
    expect(parseThemeSpec({ ...ocean, name: ' Ocean ' })?.name).toBe('Ocean')
    const { onPrimary: _o, shadowColor: _s, ...older } = ocean
    expect(parseThemeSpec(older)).toMatchObject({ onPrimary: 'auto', shadowColor: '#000000' })
    expect(parseThemeSpec({ ...ocean, shadowColor: 'black' })).toBeNull()
    expect(parseThemeSpec({ ...ocean, tone: { lightness: 2, chroma: 0.1 } })).toBeNull()
    const { secondary: _c, ...noSecondary } = ocean.colors
    expect(parseThemeSpec({ ...ocean, colors: noSecondary })?.colors.secondary).toBe(
      THEME_BASES.default.colors.secondary,
    )
    const { tone: _t, ...noTone } = ocean
    expect(parseThemeSpec(noTone)?.tone).toEqual({ lightness: 0.84, chroma: 0.15 })
    expect(parseThemeSpec({ ...ocean, onPrimary: 'grey' })).toBeNull()
  })
})
