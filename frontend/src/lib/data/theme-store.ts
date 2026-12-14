import type { ThemeId } from '$lib/types'

export const THEME_STORE_KEY = 'formulaLab.theme.v1'

export interface Theme {
  id: ThemeId
  label: string
  /** A dark theme puts `.dark` on <html>; the browser's own preference is never read. */
  scheme: 'light' | 'dark'
}

export const THEMES: readonly Theme[] = [
  { id: 'default', label: 'Default', scheme: 'dark' },
  { id: 'manuscript', label: 'Manuscript', scheme: 'light' },
  { id: 'skeuo', label: 'Skeuo', scheme: 'dark' },
  { id: 'brutal', label: 'Brutal', scheme: 'light' },
]

export const DEFAULT_THEME: ThemeId = 'default'

export function isThemeId(v: unknown): v is ThemeId {
  return THEMES.some((t) => t.id === v)
}

export function loadTheme(): ThemeId {
  try {
    const raw = localStorage.getItem(THEME_STORE_KEY)
    if (isThemeId(raw)) return raw
  } catch {
    /* storage unavailable */
  }
  return DEFAULT_THEME
}

export function saveTheme(id: ThemeId): void {
  try {
    localStorage.setItem(THEME_STORE_KEY, id)
  } catch {
    /* storage unavailable: session-only */
  }
}
