import { THEMES } from '$lib/services/theme'
import type { CustomTheme, ThemeId, ThemeShadow, ThemeSpec } from '$lib/types'
import { mix, readableOn, withAlpha } from './color'

/**
 * Every CSS variable a user theme sets on <html>, derived from its nine colours and
 * texture. A built-in theme's [data-theme] block in app.css sets the same names.
 */
export function deriveThemeVars(spec: ThemeSpec): Record<string, string> {
  const { colors: c, scheme } = spec
  const dark = scheme === 'dark'
  const shared = mix(c.wave, c.primary, 0.5)
  const inset = dark ? mix(c.background, '#000000', 0.3) : mix(c.background, c.text, 0.05)
  const panel2 = mix(c.panel, c.text, 0.06)
  const error = dark ? '#ff7a9a' : '#b3261e'
  const warn = dark ? '#ffb05c' : '#9a5a00'
  const fn = mix(shared, c.text, 0.3)
  const op = mix(c.accent, c.text, 0.2)
  const konst = mix(c.phase, c.text, 0.2)
  const shadow = shadows(spec.shadow, c.text, dark)
  return {
    'color-scheme': scheme,
    '--bg': c.background,
    '--panel': c.panel,
    '--panel2': panel2,
    '--line': c.line,
    '--text': c.text,
    '--dim': mix(c.text, c.background, 0.4),
    '--faint': mix(c.text, c.background, 0.6),
    '--vio': c.primary,
    '--vio-soft': withAlpha(c.primary, 0.2),
    '--pink': c.accent,
    '--sp-wave': c.wave,
    '--sp-spectrum': c.spectrum,
    '--sp-phase': c.phase,
    '--sp-shared': shared,
    '--inset': inset,
    '--accent-grad': `linear-gradient(135deg, ${c.primary}, ${mix(c.primary, c.accent, 0.35)})`,
    '--title-grad': `linear-gradient(90deg, ${c.accent}, ${c.primary}, ${shared})`,
    '--error': error,
    '--error-soft': mix(error, c.text, 0.25),
    '--error-note-bg': mix(error, c.background, 0.85),
    '--warn': warn,
    '--ok': c.wave,
    '--ok-note-bg': mix(c.wave, c.background, 0.85),
    '--ok-note-line': mix(c.wave, c.background, 0.5),
    '--readout': mix(c.accent, c.text, 0.4),
    '--info': shared,
    '--handle': mix(c.line, c.text, 0.25),
    '--handle-hover': mix(c.line, c.text, 0.55),
    '--row-hover': mix(c.panel, c.background, 0.5),
    '--line-hover': mix(c.line, c.text, 0.15),
    '--hover': withAlpha(c.text, 0.05),
    '--popover-bg': mix(c.panel, c.background, 0.3),
    '--shadow-popover': shadow.popover,
    '--line-width': `${spec.lineWidth}px`,
    '--shadow-panel': shadow.panel,
    '--shadow-control': shadow.control,
    '--shadow-menu': shadow.menu,
    '--code-bg': mix(inset, c.panel, 0.3),
    '--code-bg-alt': mix(c.panel, c.background, 0.5),
    '--code-text': c.text,
    '--code-text-closed': mix(c.text, c.background, 0.15),
    '--code-gutter-text': mix(c.text, c.background, 0.7),
    '--code-gutter-line': mix(c.line, c.background, 0.4),
    '--code-active-line': withAlpha(c.text, 0.03),
    '--code-guide': withAlpha(c.text, 0.05),
    '--caret': c.text,
    '--syn-fn': fn,
    '--syn-num': c.text,
    '--syn-num-hover': withAlpha(c.text, 0.1),
    '--syn-num-hover-line': withAlpha(c.text, 0.33),
    '--syn-op': op,
    '--syn-const': konst,
    '--syn-var': c.wave,
    '--syn-snip': warn,
    '--syn-err': error,
    '--syn-paren-1': op,
    '--syn-paren-2': c.wave,
    '--syn-paren-3': konst,
    '--syn-paren-4': fn,
    '--syn-paren-5': c.spectrum,
    '--syn-paren-6': c.phase,
    '--syn-match': withAlpha(c.primary, 0.33),
    '--syn-match-line': withAlpha(c.primary, 0.67),
    '--canvas-grid': mix(c.line, inset, 0.5),
    '--canvas-zero': c.line,
    '--canvas-label': mix(c.text, c.background, 0.6),
    '--wave-from': c.accent,
    '--wave-mid': c.primary,
    '--wave-to': shared,
    '--frame-sel': withAlpha(c.text, 0.95),
    '--frame-sel-glow': withAlpha(c.text, dark ? 0.9 : 0.35),
    '--frame-fade': dark ? '0.25 0.8' : '0.3 0.85',
    '--chroma-chord': dark ? '95% 62%' : '70% 40%',
    '--chroma-other': dark ? '28% 34%' : '25% 74%',
    '--chord-key-on': dark ? '90% 60%' : '65% 42%',
    '--chord-key-ring': dark ? '95% 70%' : '70% 32%',
    '--chord-key-off': dark ? '18% 22%' : '25% 86%',
    '--primary-foreground': readableOn(c.primary),
    '--secondary-foreground': c.text,
    '--sidebar-primary-foreground': readableOn(c.primary),
    '--destructive': error,
    '--radius': `${spec.radius}px`,
  }
}

function shadows(kind: ThemeShadow, text: string, dark: boolean) {
  const soft = '#000000'
  switch (kind) {
    case 'soft':
      return {
        panel: `0 1px 2px ${withAlpha(soft, 0.12)}, 0 4px 12px ${withAlpha(soft, 0.08)}`,
        control: `0 1px 2px ${withAlpha(soft, 0.15)}`,
        menu: `0 6px 18px ${withAlpha(soft, 0.2)}`,
        popover: `0 6px 18px ${withAlpha(soft, 0.2)}`,
      }
    case 'raised':
      return {
        panel: `inset 0 1px 0 #ffffff12, 0 2px 0 #0006, 0 6px 16px #0007`,
        control: `inset 0 1px 0 #ffffff1f, 0 1px 2px #000a`,
        menu: '0 10px 28px #000c',
        popover: '0 10px 28px #000c',
      }
    case 'hard':
      return {
        panel: `4px 4px 0 0 ${text}`,
        control: `2px 2px 0 0 ${text}`,
        menu: `4px 4px 0 0 ${text}`,
        popover: `4px 4px 0 0 ${text}`,
      }
    default:
      return {
        panel: '0 0 #0000',
        control: '0 0 #0000',
        menu: '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)',
        popover: dark ? '0 8px 28px #000a' : `0 6px 18px ${withAlpha('#000000', 0.2)}`,
      }
  }
}

// The variable names a user theme writes inline; switching to a built-in removes them.
const SET_KEYS = Object.keys(
  deriveThemeVars({
    name: '',
    scheme: 'dark',
    colors: {
      background: '#000000',
      panel: '#000000',
      line: '#000000',
      text: '#000000',
      primary: '#000000',
      accent: '#000000',
      wave: '#000000',
      spectrum: '#000000',
      phase: '#000000',
    },
    radius: 0,
    lineWidth: 1,
    shadow: 'none',
  }),
)

/**
 * Puts a theme on <html>. A built-in one is selected by `data-theme`; a user one
 * (or a draft being edited) is written as inline variables. `.dark` turns on
 * shadcn's dark: variants.
 */
export function applyTheme(theme: ThemeId | ThemeSpec, customs: CustomTheme[] = []): void {
  const root = document.documentElement
  const spec =
    typeof theme === 'string' ? customs.find((t) => t.id === theme) : (theme as ThemeSpec)
  if (spec) {
    const vars = deriveThemeVars(spec)
    root.dataset.theme = 'custom'
    for (const [k, v] of Object.entries(vars)) root.style.setProperty(k, v)
    root.classList.toggle('dark', spec.scheme === 'dark')
    return
  }
  for (const k of SET_KEYS) root.style.removeProperty(k)
  const builtin = THEMES.find((t) => t.id === theme) ?? THEMES[0]
  root.dataset.theme = builtin.id
  root.classList.toggle('dark', builtin.scheme === 'dark')
}
