// Data-access: user snippet dictionary (localStorage) + import/export.
import type { Snippet, SnippetCategory } from '$lib/types'

export const SNIP_STORE_KEY = 'formulaLab.userSnippets.v1'
// canonical category order for grouped display
export const SNIPPET_CATEGORIES: SnippetCategory[] = [
  'basic',
  'spectrum',
  'modulator',
  'additive',
  'q-map',
  'phase',
]

// Default snippet dictionary (seed). On first run these populate the editable
// store; afterwards the user's stored dictionary is authoritative.
export const DEFAULT_SNIPPETS: Snippet[] = [
  // basic: non-q waveform generators (time-domain, x-based)
  { label: 'tri', category: 'basic', insert: '1-2*abs(x)' },
  { label: 'square', category: 'basic', insert: '(x>0)?1:-1' },
  { label: 'fm', category: 'basic', insert: 'sin(pi*x+2*sin(pi*x))', sel: [10, 1] },
  { label: 'fm_ratio', category: 'basic', insert: 'sin(pi*x+3*sin(pi*2*x))', sel: [12, 1] },
  { label: 'pd_soft', category: 'basic', insert: 'sin(pi*sign(x)*abs(x)^.5)', sel: [22, 2] },
  { label: 'pd_hard', category: 'basic', insert: 'sin(pi*sign(x)*abs(x)^2)', sel: [22, 1] },
  // spectrum: q-based waveform generators
  {
    label: 'pccloud',
    category: 'spectrum',
    insert: 'max(0,cos((12*log2(q)-0)*pi/6))^8',
    sel: [22, 1],
  },
  { label: 'sub', category: 'spectrum', insert: '(q==1)+(q==2)*.7', caret: 16 },
  { label: 'spike_rand', category: 'spectrum', insert: '(abs(rand())>.66)*.9', sel: [14, 3] },
  {
    label: 'spike_scale',
    category: 'spectrum',
    insert: 'max(0,cos((12*log2(q)-round(12*log2(q)))*pi))^4',
    sel: [46, 1],
  },
  // additive: q-based spectral shaping (multiply/divide factor)
  { label: 'tilt', category: 'additive', insert: 'min(1,8/q)^.5', sel: [6, 1] },
  { label: 'mod_sin', category: 'additive', insert: '(.6+.4*sin(2*pi*y+q))' },
  { label: 'lpf', category: 'additive', insert: '1/(1+(q/(8+z*120))^2)', sel: [8, 1] },
  { label: 'hpf', category: 'additive', insert: '1-1/(1+(q/(8+z*120))^2)', sel: [10, 1] },
  { label: 'formant', category: 'additive', insert: '1/(1+((q-32)/3)^2)', sel: [8, 2] },
  {
    label: 'growl',
    category: 'additive',
    insert: '1/(1+((q-(3+2*sin(2*pi*y)))/1.5)^2)+.7/(1+((q-(7+3*sin(2*pi*y+1)))/2)^2)',
  },
  // q-map: remap q to another q
  { label: 'pitch_shift', category: 'q-map', insert: '(q-round(12*y))', sel: [9, 2] },
  { label: 'pitch_widener', category: 'q-map', insert: '((q-1)*3+1)', sel: [8, 1] },
  // phase: p-based phase shaping, in cycles (1 = 2π = 360°, matches Serum's p)
  { label: 'disperse', category: 'phase', insert: '.008*p^2', sel: [1, 3] },
]

export function loadSnippets(): Snippet[] {
  try {
    const raw = localStorage.getItem(SNIP_STORE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      return Array.isArray(parsed) ? (parsed as Snippet[]) : DEFAULT_SNIPPETS.slice()
    }
    const seeded = DEFAULT_SNIPPETS.slice()
    saveSnippets(seeded)
    return seeded
  } catch {
    return DEFAULT_SNIPPETS.slice() // private mode / blocked storage
  }
}

export function saveSnippets(snippets: Snippet[]): void {
  try {
    localStorage.setItem(SNIP_STORE_KEY, JSON.stringify(snippets))
  } catch {
    /* storage unavailable: keep in memory for this session */
  }
}

/** Validate + normalise a single incoming entry; returns null if invalid. */
export function normalizeImportedSnippet(s: unknown): Snippet | null {
  if (!s || typeof s !== 'object') return null
  const o = s as Record<string, unknown>
  const label = typeof o.label === 'string' ? o.label.trim() : ''
  const insert = typeof o.insert === 'string' ? o.insert : ''
  if (!/^[A-Za-z][A-Za-z0-9_]*$/.test(label)) return null // must be a typable identifier
  if (!insert.trim()) return null
  const category = (
    SNIPPET_CATEGORIES.includes(o.category as SnippetCategory) ? o.category : 'spectrum'
  ) as SnippetCategory // fallback
  const out: Snippet = { label, category, insert }
  if (Array.isArray(o.sel) && o.sel.length === 2 && o.sel.every((n) => Number.isFinite(n))) {
    out.sel = [o.sel[0], o.sel[1]]
  }
  if (Number.isFinite(o.caret)) out.caret = o.caret as number
  return out
}

export interface ImportResult {
  ok: boolean
  msg?: string
  added: number
  updated: number
  skipped: number
  snippets: Snippet[]
}

/**
 * Merge imported snippets into `current` by name (same-name overwrites, new ones
 * append). Accepts either a bare array or a {snippets:[...]} envelope.
 */
export function importSnippets(text: string, current: Snippet[]): ImportResult {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    return {
      ok: false,
      msg: 'JSONとして解析できませんでした',
      added: 0,
      updated: 0,
      skipped: 0,
      snippets: current,
    }
  }
  const arr = Array.isArray(data)
    ? data
    : data && Array.isArray((data as Record<string, unknown>).snippets)
      ? (data as { snippets: unknown[] }).snippets
      : null
  if (!arr) {
    return {
      ok: false,
      msg: 'スニペット配列が見つかりません(配列 または {snippets:[...]})',
      added: 0,
      updated: 0,
      skipped: 0,
      snippets: current,
    }
  }
  const merged = current.slice()
  let added = 0
  let updated = 0
  let skipped = 0
  for (const raw of arr) {
    const s = normalizeImportedSnippet(raw)
    if (!s) {
      skipped++
      continue
    }
    const i = merged.findIndex((u) => u.label === s.label)
    if (i >= 0) {
      merged[i] = s
      updated++
    } else {
      merged.push(s)
      added++
    }
  }
  return { ok: true, added, updated, skipped, snippets: merged }
}

/** Serialise the dictionary to the downloadable JSON envelope. */
export function exportSnippetsJson(snippets: Snippet[]): string {
  const clean = snippets.map((s) => {
    const o: Snippet = { label: s.label, category: s.category || 'spectrum', insert: s.insert }
    if (Array.isArray(s.sel)) o.sel = s.sel
    if (s.caret != null) o.caret = s.caret
    return o
  })
  return JSON.stringify({ format: 'formula-lab.snippets', version: 1, snippets: clean }, null, 2)
}
