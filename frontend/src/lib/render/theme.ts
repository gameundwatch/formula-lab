import { THEME_BASES, THEMES } from '$lib/services/theme'
import type { CustomTheme, ThemeId, ThemeShadow, ThemeSpec } from '$lib/types'
import { mix, oklchLightness, oklchToHex, readableOn, withAlpha } from './color'

/**
 * The fixed hue (OKLCH degrees) of every colour that carries a meaning: the spaces,
 * the parts of a formula and the status messages. A theme never picks these colours;
 * its tone sets how light and how vivid all of them are.
 */
export const SEMANTIC_HUES = {
  wave: 156.2,
  spectrum: 46.8,
  phase: 301.6,
  shared: 222.5,
  operator: 86.1,
  constant: 344.2,
  func: 253.3,
  ok: 165,
  paren5: 58.2,
  paren6: 298.9,
  error: 6.8,
  warn: 65.5,
  readout: 77.5,
} as const

/** The colours of the semantic hues at a theme's tone, as `#rrggbb`. */
export function semanticColors(spec: ThemeSpec): Record<keyof typeof SEMANTIC_HUES, string> {
  const { lightness, chroma } = spec.tone
  const out = {} as Record<keyof typeof SEMANTIC_HUES, string>
  for (const [k, h] of Object.entries(SEMANTIC_HUES)) {
    out[k as keyof typeof SEMANTIC_HUES] = oklchToHex(lightness, chroma, h)
  }
  return out
}

/**
 * Every CSS variable a theme sets on <html>. Built-in and user themes alike are a
 * ThemeSpec run through this one function: six colours, a tone and a texture.
 * Colours are `#rrggbb` because the canvas views read them.
 */
export function deriveThemeVars(spec: ThemeSpec): Record<string, string> {
  // Every colour comes from the spec: nothing switches on light or dark.
  const { colors: c } = spec
  const h = semanticColors(spec)
  // The well sits halfway between the panel and the background, never past either:
  // pushing it beyond the background saturated it on a vivid one.
  const inset = mix(c.panel, c.background, 0.5)
  const panel2 = mix(c.panel, c.text, 0.06)
  const shadow = shadows(spec.shadow, spec.shadowColor)
  // Pitch colours are hsl(<hue> <these>), so they are written as "s% l%".
  const tl = spec.tone.lightness
  const bl = oklchLightness(c.background)
  const sat = Math.min(1, spec.tone.chroma * 6)
  // HSL lightness reads brighter than OKLCH lightness at full saturation: 0.84 -> 62%.
  const hl = tl * 0.74
  const toward = (k: number) => bl + (hl - bl) * k
  const hsl = (sv: number, lv: number) => `${Math.round(sv * 100)}% ${Math.round(lv * 100)}%`
  const destructive = oklchToHex(spec.tone.lightness * 0.82, spec.tone.chroma, SEMANTIC_HUES.error)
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
    '--sp-wave': h.wave,
    '--sp-spectrum': h.spectrum,
    '--sp-phase': h.phase,
    '--sp-shared': h.shared,
    '--inset': inset,
    '--accent-grad': `linear-gradient(135deg, ${c.primary}, ${mix(c.primary, c.accent, 0.35)})`,
    '--title-grad': `linear-gradient(90deg, ${c.accent}, ${c.primary}, ${c.secondary})`,
    '--error': h.error,
    '--error-soft': mix(h.error, c.text, 0.25),
    '--error-note-bg': mix(h.error, c.background, 0.85),
    '--warn': h.warn,
    '--ok': h.ok,
    '--ok-note-bg': mix(h.ok, c.background, 0.85),
    '--ok-note-line': mix(h.ok, c.background, 0.5),
    '--readout': h.readout,
    '--info': c.secondary,
    '--handle': mix(c.line, c.text, 0.25),
    '--handle-hover': mix(c.line, c.text, 0.55),
    '--row-hover': mix(c.panel, c.background, 0.5),
    '--line-hover': mix(c.line, c.text, 0.15),
    '--hover': withAlpha(c.text, 0.05),
    '--popover-bg': mix(c.panel, c.background, 0.3),
    '--shadow-popover': shadow.popover,
    '--line-width': `${spec.lineWidth}px`,
    // The line around filled buttons: the theme decides whether they have one.
    '--filled-line': spec.outline ? c.line : 'transparent',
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
    '--syn-fn': h.func,
    '--syn-num': c.text,
    '--syn-num-hover': withAlpha(c.text, 0.1),
    '--syn-num-hover-line': withAlpha(c.text, 0.33),
    '--syn-op': h.operator,
    '--syn-const': h.constant,
    '--syn-var': h.ok,
    '--syn-snip': h.warn,
    '--syn-err': h.error,
    '--syn-paren-1': h.operator,
    '--syn-paren-2': h.ok,
    '--syn-paren-3': h.constant,
    '--syn-paren-4': h.func,
    '--syn-paren-5': h.paren5,
    '--syn-paren-6': h.paren6,
    '--syn-match': withAlpha(c.primary, 0.33),
    '--syn-match-line': withAlpha(c.primary, 0.67),
    '--canvas-grid': mix(c.line, inset, 0.5),
    '--canvas-zero': c.line,
    '--canvas-label': mix(c.text, c.background, 0.6),
    '--wave-from': c.accent,
    '--wave-mid': c.primary,
    '--wave-to': c.secondary,
    '--frame-sel': withAlpha(c.text, 0.95),
    '--frame-sel-glow': withAlpha(c.text, 0.6),
    '--frame-fade': '0.25 0.8',
    // The Waveform Stats lines: six hues at least 30° apart. Crest takes the readout
    // colour, as the 2D Waveform's crest readout.
    '--stat-peak': h.func,
    '--stat-rms': h.ok,
    '--stat-crest': h.readout,
    '--stat-dc': h.constant,
    '--stat-edge': h.spectrum,
    '--stat-delta': h.paren6,
    // Pitch-class colours: the hue is the pitch. Chord tones take the theme's tone;
    // the rest sit between it and the background.
    '--chroma-chord': hsl(sat, hl),
    '--chroma-other': hsl(0.25, toward(0.28)),
    '--chord-key-on': hsl(sat, hl),
    '--chord-key-ring': hsl(sat, Math.min(0.95, hl * 1.15)),
    '--chord-key-off': hsl(0.18, toward(0.12)),
    '--primary-foreground': onPrimary,
    '--secondary-foreground': c.text,
    '--sidebar-primary-foreground': onPrimary,
    // A little darker than the message red, so the delete buttons do not glare.
    '--destructive': destructive,
    // Text on a filled destructive control (Mute when on).
    '--destructive-foreground': readableOn(destructive),
    // Control borders stand out a little more than plain lines (Mute on an open row).
    '--input': mix(c.line, c.text, 0.3),
    // Secondary buttons (Export): mostly the picked secondary, a little of the panel so
    // the text on it still reads.
    '--secondary': mix(c.panel, c.secondary, 0.6),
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

/**
 * Puts a theme on <html> as inline variables, a built-in one and a user one alike.
 * `data-theme` names it (`custom` for a user theme or a draft). Nothing switches on
 * light or dark.
 */
export function applyTheme(theme: ThemeId | ThemeSpec, customs: CustomTheme[] = []): void {
  const root = document.documentElement
  let spec: ThemeSpec
  let name: string
  if (typeof theme !== 'string') {
    spec = theme
    name = 'custom'
  } else {
    const custom = customs.find((t) => t.id === theme)
    const builtin = THEMES.find((t) => t.id === theme) ?? THEMES[0]
    spec = custom ?? { name: builtin.label, ...THEME_BASES[builtin.id] }
    name = custom ? 'custom' : builtin.id
  }
  for (const [k, v] of Object.entries(deriveThemeVars(spec))) root.style.setProperty(k, v)
  root.dataset.theme = name
}
