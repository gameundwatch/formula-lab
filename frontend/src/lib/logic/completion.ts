// Logic: autocomplete candidates = language (funcs/vars/consts) + snippet dictionary.
import type { Snippet } from '$lib/types'
import { CONSTS, FN_TABLE, RAND_FNS } from './formula/language'

export type CompletionKind = 'fn' | 'var' | 'const' | 'snip'

export interface Completion {
  label: string
  kind: CompletionKind
  desc: string
  insert: string
  caret?: number
  sel?: [number, number]
}

// variables shown in completion, with descriptions (order preserved from origin)
const VAR_DESCS: [string, string][] = [
  ['q', '倍音番号(振幅)'],
  ['p', '倍音番号(位相)'],
  ['in', '入力値(Filter:波形/振幅, Phase:位相)'],
  ['y', 'フレーム0..1'],
  ['z', 'フレーム-1..1'],
  ['x', '-1..1'],
  ['w', '0..1'],
]

function buildBaseCompletions(): Completion[] {
  const out: Completion[] = []
  for (const f of FN_TABLE) {
    if (f.kind === 'fn' && f.arity === 1) {
      out.push({
        label: f.name,
        kind: 'fn',
        desc: 'fn(x)',
        insert: f.name + '()',
        caret: f.name.length + 1,
      })
    } else if (f.kind === 'fn') {
      // multi-arg (pow)
      out.push({
        label: f.name,
        kind: 'fn',
        desc: 'fn(a,b)',
        insert: f.name + '(,)',
        caret: f.name.length + 1,
      })
    } else {
      // variadic
      out.push({
        label: f.name,
        kind: 'fn',
        desc: f.desc || 'fn(a,b,…)',
        insert: f.name + '(,)',
        caret: f.name.length + 1,
      })
    }
  }
  for (const f of RAND_FNS) {
    out.push({ label: f, kind: 'fn', desc: 'random', insert: f + '()', caret: f.length + 2 })
  }
  for (const [v, d] of VAR_DESCS) {
    out.push({ label: v, kind: 'var', desc: d, insert: v })
  }
  for (const c of Object.keys(CONSTS)) {
    out.push({ label: c, kind: 'const', desc: c === 'pi' ? 'π' : 'e', insert: c })
  }
  return out
}

/** Static completions from the formula language (functions / vars / consts). */
export const BASE_COMPLETIONS: Completion[] = buildBaseCompletions()

export function snippetCompletions(snippets: Snippet[]): Completion[] {
  return snippets.map((s) => ({
    label: s.label,
    kind: 'snip' as const,
    desc: s.category || 'snippet',
    insert: s.insert,
    sel: s.sel,
    caret: s.caret,
  }))
}

/** The live completion list = language + snippet dictionary. */
export function allCompletions(snippets: Snippet[]): Completion[] {
  return BASE_COMPLETIONS.concat(snippetCompletions(snippets))
}
