import type { Snippet } from '$lib/types'

// Bumping this to .v2 would strand every snippet a user wrote by hand.
export const SNIP_STORE_KEY = 'formulaLab.userSnippets.v1'

export const TAG_RE = /^[A-Za-z][A-Za-z0-9_]*$/
export const TAG_MAX_LENGTH = 32
export const TAGS_PER_SNIPPET = 8

// Tags state a purpose. The variable space is derivable from the text and is
// deliberately not one of them. These strings ship in the UI, so English only.
export const DEFAULT_SNIPPETS: Snippet[] = [
  { label: 'tri', insert: '1-2*abs(x)', tags: ['osc'] },
  { label: 'square', insert: '(x>0)?1:-1', tags: ['osc'] },
  { label: 'pwm', insert: '(x>z)?1:-1', tags: ['osc', 'motion'] },
  { label: 'fold', insert: 'sin(2*pi*x*(1+3*y))', tags: ['osc', 'motion'] },
  { label: 'fm', insert: 'sin(pi*x+2*sin(pi*x))', tags: ['osc', 'fm'] },
  { label: 'fm_ratio', insert: 'sin(pi*x+3*sin(pi*2*x))', tags: ['osc', 'fm'] },
  { label: 'pd_soft', insert: 'sin(pi*sign(x)*abs(x)^.5)', tags: ['osc', 'phase_distortion'] },
  { label: 'pd_hard', insert: 'sin(pi*sign(x)*abs(x)^2)', tags: ['osc', 'phase_distortion'] },
  { label: 'saw_series', insert: '1/q', tags: ['harmonic'] },
  { label: 'odd_only', insert: '(q%2)/q', tags: ['harmonic'] },
  { label: 'sub', insert: '(q==1)+(q==2)*.7', tags: ['harmonic'] },
  { label: 'spike_rand', insert: '(abs(rand())>.66)*.9', tags: ['harmonic', 'random'] },
  {
    label: 'spike_scale',
    insert: 'max(0,cos((12*log2(q)-round(12*log2(q)))*pi))^4',
    tags: ['harmonic', 'tuning'],
  },
  {
    label: 'pccloud',
    insert: 'max(0,cos((12*log2(q)-0)*pi/6))^8',
    tags: ['harmonic', 'tuning'],
  },
  { label: 'tilt', insert: 'min(1,8/q)^.5', tags: ['additive'] },
  { label: 'mod_sin', insert: '(.6+.4*sin(2*pi*y+q))', tags: ['additive', 'motion'] },
  { label: 'lpf', insert: '1/(1+(q/(8+z*120))^2)', tags: ['filter', 'motion'] },
  { label: 'hpf', insert: '1-1/(1+(q/(8+z*120))^2)', tags: ['filter', 'motion'] },
  { label: 'formant', insert: '1/(1+((q-32)/3)^2)', tags: ['filter', 'formant'] },
  {
    label: 'growl',
    insert: '1/(1+((q-(3+2*sin(2*pi*y)))/1.5)^2)+.7/(1+((q-(7+3*sin(2*pi*y+1)))/2)^2)',
    tags: ['filter', 'formant', 'motion'],
  },
  { label: 'pitch_shift', insert: '(q-round(12*y))', tags: ['pitch', 'motion'] },
  { label: 'pitch_widener', insert: '((q-1)*3+1)', tags: ['pitch'] },
  { label: 'disperse', insert: '.008*p^2', tags: ['dispersion'] },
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

/**
 * Drops what it cannot accept — a malformed tag, and everything past the eighth
 * — rather than rejecting the snippet that carries it.
 */
export function normalizeTags(raw: unknown): string[] {
  if (!Array.isArray(raw)) return []
  const out: string[] = []
  for (const t of raw) {
    if (typeof t !== 'string' || t.length > TAG_MAX_LENGTH || !TAG_RE.test(t)) continue
    const tag = t.toLowerCase()
    if (!out.includes(tag)) out.push(tag)
    if (out.length === TAGS_PER_SNIPPET) break
  }
  return out
}

export function normalizeImportedSnippet(s: unknown): Snippet | null {
  if (!s || typeof s !== 'object') return null
  const o = s as Record<string, unknown>
  const label = typeof o.label === 'string' ? o.label.trim() : ''
  const insert = typeof o.insert === 'string' ? o.insert : ''
  if (!/^[A-Za-z][A-Za-z0-9_]*$/.test(label)) return null // must be a typable identifier
  if (!insert.trim()) return null
  const out: Snippet = { label, insert }
  const tags = normalizeTags(o.tags)
  if (tags.length) out.tags = tags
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
 * Merged by name: a same-name entry overwrites, a new one appends. Accepts
 * either a bare array or a `{snippets:[...]}` envelope.
 */
export function importSnippets(text: string, current: Snippet[]): ImportResult {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    return {
      ok: false,
      msg: 'Could not parse the file as JSON',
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
      msg: 'No snippet array found (expected an array or {snippets:[...]})',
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

export function exportSnippetsJson(snippets: Snippet[]): string {
  const clean = snippets.map((s) => {
    const o: Snippet = { label: s.label, insert: s.insert }
    if (s.tags?.length) o.tags = s.tags.slice()
    return o
  })
  // Nothing reads `version` back — it is here as the place to branch from when
  // the shape one day breaks in a way field-by-field reading cannot absorb.
  return JSON.stringify({ format: 'formula-lab.snippets', version: 2, snippets: clean }, null, 2)
}
