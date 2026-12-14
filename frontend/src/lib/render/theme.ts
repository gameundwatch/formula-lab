import { THEMES } from '$lib/services/theme'
import type { ThemeId } from '$lib/types'

/** Puts the theme on <html>: the id selects the CSS block, `.dark` turns on shadcn's dark: variants. */
export function applyTheme(id: ThemeId): void {
  const root = document.documentElement
  const theme = THEMES.find((t) => t.id === id) ?? THEMES[0]
  root.dataset.theme = theme.id
  root.classList.toggle('dark', theme.scheme === 'dark')
}
