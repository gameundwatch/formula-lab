import type {
  BuiltinThemeId,
  CustomTheme,
  ThemeColors,
  ThemeId,
  ThemeOnPrimary,
  ThemeShadow,
  ThemeSpec,
} from '$lib/types'

export const THEME_STORE_KEY = 'formulaLab.theme.v1'
// Bumping this to .v2 would strand every theme a user made.
export const CUSTOM_THEMES_KEY = 'formulaLab.customThemes.v1'

export const THEME_FILE_FORMAT = 'formula-lab.theme'
export const THEME_FILE_VERSION = 1
export const THEME_NAME_MAX = 40
export const THEME_RADIUS_MAX = 24
export const THEME_LINE_WIDTHS = [1, 2, 3] as const
export const THEME_SHADOWS: readonly ThemeShadow[] = ['none', 'soft', 'raised', 'hard']
export const TONE_LIGHTNESS = { min: 0.3, max: 0.9 } as const
export const TONE_CHROMA = { min: 0.04, max: 0.25 } as const
export const THEME_ON_PRIMARY: readonly ThemeOnPrimary[] = ['auto', 'white', 'black']

export interface Theme {
  id: BuiltinThemeId
  label: string
}

/** Each one's colours live in app.css; the browser's light/dark preference is never read. */
export const THEMES: readonly Theme[] = [
  { id: 'default', label: 'Default' },
  { id: 'manuscript', label: 'Manuscript' },
  { id: 'skeuo', label: 'Skeuo' },
  { id: 'brutal', label: 'Brutal' },
]

export const DEFAULT_THEME: BuiltinThemeId = 'default'

/**
 * The built-in themes as a starting point for a new one ("Base"). The values are
 * the same as the [data-theme] blocks in app.css.
 */
export const THEME_BASES: Record<BuiltinThemeId, Omit<ThemeSpec, 'name'>> = {
  default: {
    colors: {
      background: '#0f0e16',
      panel: '#181624',
      line: '#2a2740',
      text: '#ece9f4',
      primary: '#7c5cff',
      accent: '#ff5cd0',
      secondary: '#4cc9f0',
    },
    tone: { lightness: 0.84, chroma: 0.15 },
    radius: 10,
    lineWidth: 1,
    shadow: 'none',
    outline: false,
    shadowColor: '#000000',
    onPrimary: 'auto',
  },
  manuscript: {
    colors: {
      background: '#f3eee2',
      panel: '#faf7ef',
      line: '#d5cbb5',
      text: '#1f1b16',
      primary: '#2c4a8a',
      accent: '#b8322a',
      secondary: '#115e78',
    },
    tone: { lightness: 0.42, chroma: 0.11 },
    radius: 4,
    lineWidth: 1,
    shadow: 'soft',
    outline: false,
    shadowColor: '#4a3b1f',
    onPrimary: 'auto',
  },
  skeuo: {
    colors: {
      background: '#1b1c1f',
      panel: '#2a2c30',
      line: '#4a4e55',
      text: '#ebe6da',
      primary: '#e2a23a',
      accent: '#ff7a52',
      secondary: '#5fd3ea',
    },
    tone: { lightness: 0.82, chroma: 0.16 },
    radius: 8,
    lineWidth: 1,
    shadow: 'raised',
    outline: false,
    shadowColor: '#000000',
    onPrimary: 'auto',
  },
  brutal: {
    colors: {
      background: '#ffde59',
      panel: '#ffffff',
      line: '#000000',
      text: '#000000',
      primary: '#2f5bff',
      accent: '#ff3ea5',
      secondary: '#00a3d9',
    },
    tone: { lightness: 0.55, chroma: 0.2 },
    radius: 0,
    lineWidth: 2,
    shadow: 'hard',
    outline: true,
    shadowColor: '#000000',
    onPrimary: 'auto',
  },
}

const COLOR_KEYS: (keyof ThemeColors)[] = [
  'background',
  'panel',
  'line',
  'text',
  'primary',
  'accent',
  'secondary',
]
const HEX_RE = /^#[0-9a-f]{6}$/i

export function isBuiltinThemeId(v: unknown): v is BuiltinThemeId {
  return THEMES.some((t) => t.id === v)
}

export function isCustomThemeId(v: unknown): v is `custom:${string}` {
  return typeof v === 'string' && /^custom:\d+$/.test(v)
}

/** Returns the spec when every field is present and in range, null otherwise. */
export function parseThemeSpec(o: unknown): ThemeSpec | null {
  if (!o || typeof o !== 'object') return null
  const r = o as Record<string, unknown>
  const name = typeof r.name === 'string' ? r.name.trim().slice(0, THEME_NAME_MAX) : ''
  if (!name) return null
  const c = r.colors as Record<string, unknown> | undefined
  if (!c || typeof c !== 'object') return null
  const colors = {} as ThemeColors
  for (const k of COLOR_KEYS) {
    // Absent in themes saved before it existed: the default theme's secondary.
    const v = k === 'secondary' ? (c[k] ?? THEME_BASES.default.colors.secondary) : c[k]
    if (typeof v !== 'string' || !HEX_RE.test(v)) return null
    colors[k] = v.toLowerCase()
  }
  const radius = r.radius
  if (typeof radius !== 'number' || !Number.isFinite(radius)) return null
  if (radius < 0 || radius > THEME_RADIUS_MAX) return null
  if (!THEME_LINE_WIDTHS.includes(r.lineWidth as 1 | 2 | 3)) return null
  if (!THEME_SHADOWS.includes(r.shadow as ThemeShadow)) return null
  // Absent in themes saved before it existed: the default tone.
  const tone = (r.tone ?? { lightness: 0.84, chroma: 0.15 }) as Record<string, unknown>
  const inRange = (v: unknown, b: { min: number; max: number }) =>
    typeof v === 'number' && Number.isFinite(v) && v >= b.min && v <= b.max
  if (!inRange(tone.lightness, TONE_LIGHTNESS) || !inRange(tone.chroma, TONE_CHROMA)) return null
  // Absent in themes saved before they existed: black shadows, text picked automatically.
  const shadowColor = r.shadowColor ?? '#000000'
  if (typeof shadowColor !== 'string' || !HEX_RE.test(shadowColor)) return null
  const onPrimary = r.onPrimary ?? 'auto'
  if (!THEME_ON_PRIMARY.includes(onPrimary as ThemeOnPrimary)) return null
  return {
    name,
    colors,
    tone: { lightness: tone.lightness as number, chroma: tone.chroma as number },
    radius: Math.round(radius),
    lineWidth: r.lineWidth as number,
    shadow: r.shadow as ThemeShadow,
    // Absent in themes saved before it existed: no outline.
    outline: r.outline === true,
    shadowColor: shadowColor.toLowerCase(),
    onPrimary: onPrimary as ThemeOnPrimary,
  }
}

/** The next free `custom:<n>`; ids are never reused while the theme exists. */
export function nextCustomThemeId(existing: CustomTheme[]): `custom:${string}` {
  const used = existing.map((t) => Number(t.id.slice('custom:'.length)))
  return `custom:${used.length ? Math.max(...used) + 1 : 1}`
}

export function loadTheme(): ThemeId {
  try {
    const raw = localStorage.getItem(THEME_STORE_KEY)
    if (isBuiltinThemeId(raw) || isCustomThemeId(raw)) return raw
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

export function loadCustomThemes(): CustomTheme[] {
  try {
    const raw = localStorage.getItem(CUSTOM_THEMES_KEY)
    if (!raw) return []
    const arr = JSON.parse(raw) as unknown
    if (!Array.isArray(arr)) return []
    const out: CustomTheme[] = []
    for (const o of arr) {
      const id = (o as { id?: unknown })?.id
      const spec = parseThemeSpec(o)
      if (spec && isCustomThemeId(id) && !out.some((t) => t.id === id)) out.push({ id, ...spec })
    }
    return out
  } catch {
    return []
  }
}

export function saveCustomThemes(themes: CustomTheme[]): void {
  try {
    localStorage.setItem(CUSTOM_THEMES_KEY, JSON.stringify(themes))
  } catch {
    /* storage unavailable: session-only */
  }
}

export function themeToJson(spec: ThemeSpec): string {
  const { name, colors, tone, radius, lineWidth, shadow, outline, shadowColor, onPrimary } = spec
  return JSON.stringify(
    {
      format: THEME_FILE_FORMAT,
      version: THEME_FILE_VERSION,
      theme: { name, colors, tone, radius, lineWidth, shadow, outline, shadowColor, onPrimary },
    },
    null,
    2,
  )
}

export type ThemeImportResult = { ok: true; theme: CustomTheme } | { ok: false; msg: string }

/** Reads a theme file and returns it as a new user theme with a fresh id. */
export function importTheme(text: string, existing: CustomTheme[]): ThemeImportResult {
  let o: unknown
  try {
    o = JSON.parse(text)
  } catch {
    return { ok: false, msg: 'Could not parse the file as JSON' }
  }
  const r = o as Record<string, unknown>
  if (!r || r.format !== THEME_FILE_FORMAT) return { ok: false, msg: 'Not a theme file' }
  if (r.version !== THEME_FILE_VERSION)
    return { ok: false, msg: `Unsupported version: ${String(r.version)}` }
  const spec = parseThemeSpec(r.theme)
  if (!spec) return { ok: false, msg: 'The theme has a missing or invalid value' }
  return { ok: true, theme: { id: nextCustomThemeId(existing), ...spec } }
}
