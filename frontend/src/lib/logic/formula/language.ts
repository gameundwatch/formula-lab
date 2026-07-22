// Serum-compatible formula language definition (single source of truth).
// Every function the parser / compiler / highlighter / autocomplete know about
// is declared ONCE here; derived tables are built from it.
import type { VfHelpers } from '$lib/types'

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
export const VARS = new Set(['x', 'w', 'y', 'z', 'q'])
// Phase formulas use Serum's hidden variable `p` (harmonic index on the phase
// plane) instead of q; same eval slot, different vocabulary. `in` = the existing
// phase of that harmonic (cycles [0,1), sin-basis).
export const PHASE_VARS = new Set(['x', 'w', 'y', 'z', 'p', 'in'])
// Filter (in-) formulas reference the incoming sample as `in`. With q present
// they switch to the FFT-bin domain; without q they are time-domain.
export const IN_VARS = new Set(['x', 'w', 'y', 'z', 'q', 'in'])
export const CONSTS: Record<string, string> = { pi: 'Math.PI', e: 'Math.E' }

// variadic-function helpers injected as VF into a compiled fn
export const VF: VfHelpers = {
  min: (a) => Math.min.apply(null, a),
  max: (a) => Math.max.apply(null, a),
  sum: (a) => a.reduce((s, v) => s + v, 0),
  avg: (a) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0),
}
