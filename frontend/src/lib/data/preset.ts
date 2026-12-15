import type { OutMode, OutputMode, Preset, SignalOutputs, Stage } from '$lib/types'

export const PRESET_FORMAT_VERSION = 1
export const FORMULA_STORE_KEY = 'formulaLab.formulas.v2'
export const URL_SAFE_LIMIT = 2000 // practical safe URL length across browsers/servers

function parseOutputMode(v: unknown): OutputMode | undefined {
  return v === 'raw' || v === 'clamp' || v === 'normalize' ? v : undefined
}

function parseOutMode(v: unknown): OutMode | undefined {
  return v === 'clamp' || v === 'normalize' ? v : undefined
}

/** Unknown modes are dropped, so the formula takes its default. */
export function parseOutputs(v: unknown): SignalOutputs | undefined {
  if (!v || typeof v !== 'object') return undefined
  const o = v as Record<string, unknown>
  const out: SignalOutputs = {}
  const base = parseOutputMode(o.base)
  const fin = parseOutMode(o.out)
  if (base) out.base = base
  if (fin) out.out = fin
  return Object.keys(out).length ? out : undefined
}

function parseStage(s: unknown): Stage | null {
  if (!s || typeof s !== 'object') return null
  const o = s as Record<string, unknown>
  if (typeof o.src !== 'string') return null
  if (o.type !== 'wave' && o.type !== 'spectrum' && o.type !== 'phase') return null
  const stage: Stage = { type: o.type, src: o.src, isMuted: !!o.isMuted }
  const output = parseOutputMode(o.output)
  if (output) stage.output = output
  return stage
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

export function buildPreset(
  name: string,
  base: string,
  chain: Stage[],
  output?: SignalOutputs,
): Preset {
  const preset: Preset = { formatVersion: PRESET_FORMAT_VERSION, name, base, chain }
  const parsed = parseOutputs(output)
  if (parsed) preset.output = parsed
  return preset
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
    output: preset.output,
  }
}

export function presetToJson(preset: Preset): string {
  return JSON.stringify(toPayload(preset), null, 2)
}

export function presetToCompactJson(preset: Preset): string {
  return JSON.stringify(toPayload(preset))
}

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
    ...(parseOutputs(o.output) ? { output: parseOutputs(o.output) } : {}),
  }
}

export function saveWorkingState(base: string, chain: Stage[], output?: SignalOutputs): void {
  try {
    localStorage.setItem(
      FORMULA_STORE_KEY,
      JSON.stringify({
        formatVersion: PRESET_FORMAT_VERSION,
        base,
        chain,
        output: parseOutputs(output),
      }),
    )
  } catch {
    /* storage unavailable: session-only */
  }
}

export function loadWorkingState(): {
  base: string
  chain: Stage[]
  output?: SignalOutputs
} | null {
  try {
    const raw = localStorage.getItem(FORMULA_STORE_KEY)
    if (raw) {
      const o = JSON.parse(raw) as Record<string, unknown>
      if (o && typeof o.base === 'string') {
        return { base: o.base, chain: parseChain(o.chain), output: parseOutputs(o.output) }
      }
    }
  } catch {
    /* ignore */
  }
  return null
}
