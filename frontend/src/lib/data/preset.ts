import type { Preset, Stage } from '$lib/types'

export const PRESET_FORMAT_VERSION = 1
export const FORMULA_STORE_KEY = 'formulaLab.formulas.v2'
export const URL_SAFE_LIMIT = 2000 // practical safe URL length across browsers/servers

function parseStage(s: unknown): Stage | null {
  if (!s || typeof s !== 'object') return null
  const o = s as Record<string, unknown>
  if (typeof o.src !== 'string') return null
  if (o.type !== 'wave' && o.type !== 'spectrum' && o.type !== 'phase') return null
  return { type: o.type, src: o.src, isMuted: !!o.isMuted }
}

/** Invalid entries are dropped. */
export function parseChain(arr: unknown): Stage[] {
  if (!Array.isArray(arr)) return []
  const out: Stage[] = []
  for (const s of arr) {
    const st = parseStage(s)
    if (st) out.push(st)
  }
  return out
}

export function buildPreset(name: string, base: string, chain: Stage[]): Preset {
  return { formatVersion: PRESET_FORMAT_VERSION, name, base, chain }
}

/** File JSON and the URL hash share this shape. */
export function toPayload(preset: Preset) {
  const name = preset.name.trim()
  return {
    format: 'formula-lab.preset',
    formatVersion: PRESET_FORMAT_VERSION,
    name: name || undefined,
    base: preset.base,
    chain: preset.chain,
  }
}

export function presetToJson(preset: Preset): string {
  return JSON.stringify(toPayload(preset), null, 2)
}

export function presetToCompactJson(preset: Preset): string {
  return JSON.stringify(toPayload(preset))
}

/** Returns null if the text is not a valid preset. */
export function parsePreset(text: string): Preset | null {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    return null
  }
  if (!data || typeof data !== 'object') return null
  const o = data as Record<string, unknown>
  if (typeof o.base !== 'string' || !o.base.trim()) return null
  return {
    formatVersion: PRESET_FORMAT_VERSION,
    name: typeof o.name === 'string' ? o.name : '',
    base: o.base,
    chain: parseChain(o.chain),
  }
}

// ---- working-state persistence ----
export function saveWorkingState(base: string, chain: Stage[]): void {
  try {
    localStorage.setItem(
      FORMULA_STORE_KEY,
      JSON.stringify({ formatVersion: PRESET_FORMAT_VERSION, base, chain }),
    )
  } catch {
    /* storage unavailable: session-only */
  }
}

export function loadWorkingState(): { base: string; chain: Stage[] } | null {
  try {
    const raw = localStorage.getItem(FORMULA_STORE_KEY)
    if (raw) {
      const o = JSON.parse(raw) as Record<string, unknown>
      if (o && typeof o.base === 'string') {
        return { base: o.base, chain: parseChain(o.chain) }
      }
    }
  } catch {
    /* ignore */
  }
  return null
}
