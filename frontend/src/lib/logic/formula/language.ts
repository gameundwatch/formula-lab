import type { FormulaSpace, VfHelpers } from '$lib/types'

export interface FnEntry {
  name: string
  kind: 'fn' | 'vfn'
  arity?: number
  js: string
  desc?: string
}

export const FN_TABLE: FnEntry[] = [
  // trig
  { name: 'sin', kind: 'fn', arity: 1, js: 'Math.sin' },
  { name: 'cos', kind: 'fn', arity: 1, js: 'Math.cos' },
  { name: 'tan', kind: 'fn', arity: 1, js: 'Math.tan' },
  { name: 'asin', kind: 'fn', arity: 1, js: 'Math.asin' },
  { name: 'acos', kind: 'fn', arity: 1, js: 'Math.acos' },
  { name: 'atan', kind: 'fn', arity: 1, js: 'Math.atan' },
  { name: 'sinh', kind: 'fn', arity: 1, js: 'Math.sinh' },
  { name: 'cosh', kind: 'fn', arity: 1, js: 'Math.cosh' },
  { name: 'tanh', kind: 'fn', arity: 1, js: 'Math.tanh' },
  { name: 'asinh', kind: 'fn', arity: 1, js: 'Math.asinh' },
  { name: 'acosh', kind: 'fn', arity: 1, js: 'Math.acosh' },
  { name: 'atanh', kind: 'fn', arity: 1, js: 'Math.atanh' },
  // algebraic
  { name: 'abs', kind: 'fn', arity: 1, js: 'Math.abs' },
  { name: 'sqrt', kind: 'fn', arity: 1, js: 'Math.sqrt' },
  { name: 'exp', kind: 'fn', arity: 1, js: 'Math.exp' },
  { name: 'floor', kind: 'fn', arity: 1, js: 'Math.floor' },
  { name: 'ceil', kind: 'fn', arity: 1, js: 'Math.ceil' },
  { name: 'rint', kind: 'fn', arity: 1, js: 'Math.round' },
  { name: 'round', kind: 'fn', arity: 1, js: 'Math.round' },
  { name: 'sign', kind: 'fn', arity: 1, js: 'Math.sign' },
  // logs (Serum: log = base 10, ln = base e)
  { name: 'log2', kind: 'fn', arity: 1, js: 'Math.log2' },
  { name: 'log10', kind: 'fn', arity: 1, js: 'Math.log10' },
  { name: 'log', kind: 'fn', arity: 1, js: 'Math.log10' },
  { name: 'ln', kind: 'fn', arity: 1, js: 'Math.log' },
  { name: 'pow', kind: 'fn', arity: 2, js: 'Math.pow' },
  // variadic
  { name: 'min', kind: 'vfn', js: 'VF.min', desc: 'fn(a,b,…)' },
  { name: 'max', kind: 'vfn', js: 'VF.max', desc: 'fn(a,b,…)' },
  { name: 'sum', kind: 'vfn', js: 'VF.sum', desc: 'fn(a,b,…)' },
  { name: 'avg', kind: 'vfn', js: 'VF.avg', desc: 'fn(a,b,…)' },
]

export const FUNCS: Record<string, string> = Object.fromEntries(
  FN_TABLE.filter((f) => f.kind === 'fn').map((f) => [f.name, f.js]),
)
export const VFUNCS: Record<string, string> = Object.fromEntries(
  FN_TABLE.filter((f) => f.kind === 'vfn').map((f) => [f.name, f.js]),
)
export const FN_ARITY: Record<string, number> = Object.fromEntries(
  FN_TABLE.filter((f) => f.kind === 'fn').map((f) => [f.name, f.arity ?? 1]),
)
export const RAND_FNS = ['rand', 'rrnd']

export const SPACE_VARS: Record<FormulaSpace, Set<string>> = {
  wave: new Set(['x', 'w', 'y', 'z', 'in']),
  spectrum: new Set(['q', 'y', 'z', 'in']),
  phase: new Set(['p', 'y', 'z', 'in']),
}

/** Base has no incoming signal, so no `in`. */
export function varsFor(space: FormulaSpace, isBase = false): Set<string> {
  if (!isBase) return SPACE_VARS[space]
  const vars = new Set(SPACE_VARS[space])
  vars.delete('in')
  return vars
}

/**
 * Null when the text names no space: empty, constant, or shared variables only.
 * As in Serum 2 (v0.9.0 §4), `q` wins over `p`, and case counts: `Q` is not `q`.
 */
export function getFormulaSpace(src: string): FormulaSpace | null {
  const ids = src.match(/[a-zA-Z_][a-zA-Z0-9_]*/g)
  if (!ids) return null
  const names = new Set(ids)
  if (names.has('q')) return 'spectrum'
  if (names.has('p')) return 'phase'
  if (names.has('x') || names.has('w')) return 'wave'
  return null
}

/**
 * Where Serum 2 would read the text differently. Serum does not parse to decide the
 * mode; it scans the letters (v0.9.0 §4): `q` not before `r`, `p` not before `i` nor
 * after `x`, and `in` not after `r` or `s`. So a name like `min` counts as `in`, and
 * `pow` as `p`. Formula Lab reads names, not letters, and does not copy this; it only
 * says where the two part ways. The same scan decides whether Serum fills one frame or
 * all of them. Empty when they agree.
 */
export function serumReadsDifferently(src: string): string[] {
  const names = new Set(src.match(/[a-zA-Z_][a-zA-Z0-9_]*/g) ?? [])
  const scanMode: FormulaSpace = /q(?!r)/.test(src)
    ? 'spectrum'
    : /(?<!x)p(?!i)/.test(src)
      ? 'phase'
      : 'wave'
  const ownMode = getFormulaSpace(src) ?? 'wave'
  const out: string[] = []
  if (scanMode !== ownMode) {
    const culprit = [...names].find((n) => n !== 'p' && n !== 'q' && /q(?!r)|(?<!x)p(?!i)/.test(n))
    out.push(
      `Serum reads this as a ${scanMode} formula` +
        (culprit ? ` (it counts the letters in "${culprit}")` : ''),
    )
  }
  if (!names.has('in')) {
    const culprit = [...names].find((n) => /(?<![rs])in/.test(n))
    if (culprit) out.push(`Serum counts "${culprit}" as the variable in`)
  }
  // Serum makes every frame only when it finds the letter y or z (v0.10.0 §6); Formula
  // Lab always fills all its frames, so a formula without them parts ways
  if (!/[yz]/.test(src)) out.push('Serum fills only the current frame (it finds no y or z)')
  return out
}

export const CONSTS: Record<string, string> = { pi: 'Math.PI', e: 'Math.E' }

export const VF: VfHelpers = {
  min: (a) => Math.min.apply(null, a),
  max: (a) => Math.max.apply(null, a),
  sum: (a) => a.reduce((s, v) => s + v, 0),
  avg: (a) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0),
  // Serum 2's own `%` (v0.9.0 §2): both sides become integers by adding 0.5 and cutting
  // toward zero, the divisor is at least 1, and the sign follows the dividend (C's `%`).
  mod: (a, b) => Math.trunc(a + 0.5) % Math.max(Math.trunc(b + 0.5), 1),
}
