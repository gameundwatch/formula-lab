import { THEMES } from '$lib/services/theme'
import type { CustomTheme, ThemeId, ThemeShadow, ThemeSpec } from '$lib/types'
import { mix, oklchToHex, readableOn, withAlpha } from './color'

/** The fixed hue of each space colour (OKLCH degrees); the same numbers are in app.css. */
export const SPACE_HUES = { wave: 156.2, spectrum: 46.8, phase: 301.6, shared: 222.5 } as const

/**
 * Every CSS variable a user theme sets on <html>, derived from its six colours, the
 * tone of the space colours and its texture. A built-in theme's [data-theme] block in app.css sets the same names.
 */
export function deriveThemeVars(spec: ThemeSpec): Record<string, string> {
  // Every colour comes from the picked ones: nothing switches on light or dark.
  const { colors: c } = spec
  const { lightness: sl, chroma: sc } = spec.spaceTone
  const wave = oklchToHex(sl, sc, SPACE_HUES.wave)
  const spectrum = oklchToHex(sl, sc, SPACE_HUES.spectrum)
  const phase = oklchToHex(sl, sc, SPACE_HUES.phase)
  const shared = oklchToHex(sl, sc, SPACE_HUES.shared)
  // The well sits as far past the background as the panel sits before it.
  const inset = mix(c.panel, c.background, 1.5)
  const panel2 = mix(c.panel, c.text, 0.06)
  // Fixed hues, pulled toward the text so they read on that theme's background.
  const error = mix('#e5484d', c.text, 0.25)
  const warn = mix('#e8a33c', c.text, 0.25)
  const fn = mix(shared, c.text, 0.3)
  const op = mix(c.accent, c.text, 0.2)
  const konst = mix(phase, c.text, 0.2)
  const shadow = shadows(spec.shadow, spec.shadowColor)
  const onPrimary =
    spec.onPrimary === 'white'
      ? '#ffffff'
      : spec.onPrimary === 'black'
        ? '#000000'
        : readableOn(c.primary)
  return {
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
    '--sp-l': String(sl),
    '--sp-c': String(sc),
    '--sp-wave': wave,
    '--sp-spectrum': spectrum,
    '--sp-phase': phase,
    '--sp-shared': shared,
    '--inset': inset,
    '--accent-grad': `linear-gradient(135deg, ${c.primary}, ${mix(c.primary, c.accent, 0.35)})`,
    '--title-grad': `linear-gradient(90deg, ${c.accent}, ${c.primary}, ${shared})`,
    '--error': error,
    '--error-soft': mix(error, c.text, 0.25),
    '--error-note-bg': mix(error, c.background, 0.85),
    '--warn': warn,
    '--ok': wave,
    '--ok-note-bg': mix(wave, c.background, 0.85),
    '--ok-note-line': mix(wave, c.background, 0.5),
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
    '--syn-var': wave,
    '--syn-snip': warn,
    '--syn-err': error,
    '--syn-paren-1': op,
    '--syn-paren-2': wave,
    '--syn-paren-3': konst,
    '--syn-paren-4': fn,
    '--syn-paren-5': spectrum,
    '--syn-paren-6': phase,
    '--syn-match': withAlpha(c.primary, 0.33),
    '--syn-match-line': withAlpha(c.primary, 0.67),
    '--canvas-grid': mix(c.line, inset, 0.5),
    '--canvas-zero': c.line,
    '--canvas-label': mix(c.text, c.background, 0.6),
    '--wave-from': c.accent,
    '--wave-mid': c.primary,
    '--wave-to': shared,
    '--frame-sel': withAlpha(c.text, 0.95),
    '--frame-sel-glow': withAlpha(c.text, 0.6),
    '--frame-fade': '0.25 0.8',
    // Pitch-class colours: mid lightness reads on a light or a dark well.
    '--chroma-chord': '85% 52%',
    '--chroma-other': '25% 50%',
    '--chord-key-on': '85% 55%',
    '--chord-key-ring': '90% 40%',
    '--chord-key-off': '15% 45%',
    '--primary-foreground': onPrimary,
    '--secondary-foreground': c.text,
    '--sidebar-primary-foreground': onPrimary,
    '--destructive': error,
    '--radius': `${spec.radius}px`,
    '--control': panel2,
    '--control-hover': mix(c.panel, c.text, 0.12),
  }
}

function shadows(kind: ThemeShadow, color: string) {
  const a = (alpha: number) => withAlpha(color, alpha)
  switch (kind) {
    case 'soft':
      return {
        panel: `0 1px 2px ${a(0.12)}, 0 4px 12px ${a(0.08)}`,
        control: `0 1px 2px ${a(0.15)}`,
        menu: `0 6px 18px ${a(0.2)}`,
        popover: `0 6px 18px ${a(0.2)}`,
      }
    case 'raised':
      // The top highlight is light, not shadow, so it stays white.
      return {
        panel: `inset 0 1px 0 #ffffff12, 0 2px 0 ${a(0.4)}, 0 6px 16px ${a(0.47)}`,
        control: `inset 0 1px 0 #ffffff1f, 0 1px 2px ${a(0.67)}`,
        menu: `0 10px 28px ${a(0.8)}`,
        popover: `0 10px 28px ${a(0.8)}`,
      }
    case 'hard':
      return {
        panel: `4px 4px 0 0 ${color}`,
        control: `2px 2px 0 0 ${color}`,
        menu: `4px 4px 0 0 ${color}`,
        popover: `4px 4px 0 0 ${color}`,
      }
    default:
      return {
        panel: '0 0 #0000',
        control: '0 0 #0000',
        menu: `0 4px 6px -1px ${a(0.1)}, 0 2px 4px -2px ${a(0.1)}`,
        popover: `0 8px 28px ${a(0.4)}`,
      }
  }
}

// The variable names a user theme writes inline; switching to a built-in removes them.
const SET_KEYS = Object.keys(
  deriveThemeVars({
    name: '',
    colors: {
      background: '#000000',
      panel: '#000000',
      line: '#000000',
      text: '#000000',
      primary: '#000000',
      accent: '#000000',
    },
    spaceTone: { lightness: 0.5, chroma: 0.1 },
    radius: 0,
    lineWidth: 1,
    shadow: 'none',
    shadowColor: '#000000',
    onPrimary: 'auto',
  }),
)

/**
 * Puts a theme on <html>. A built-in one is selected by `data-theme`; a user one
 * (or a draft being edited) is written as inline variables. Nothing switches on light
 * or dark.
 */
export function applyTheme(theme: ThemeId | ThemeSpec, customs: CustomTheme[] = []): void {
  const root = document.documentElement
  const spec =
    typeof theme === 'string' ? customs.find((t) => t.id === theme) : (theme as ThemeSpec)
  if (spec) {
    const vars = deriveThemeVars(spec)
    root.dataset.theme = 'custom'
    for (const [k, v] of Object.entries(vars)) root.style.setProperty(k, v)
    return
  }
  for (const k of SET_KEYS) root.style.removeProperty(k)
  const builtin = THEMES.find((t) => t.id === theme) ?? THEMES[0]
  root.dataset.theme = builtin.id
}
