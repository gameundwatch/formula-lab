import type { FormulaSpace } from '$lib/types'
import { CONSTS, FN_TABLE, RAND_FNS, SPACE_VARS } from './formula/language'

/** Parenthesis depth is respected, so internal +/- are not split. */
export function splitTopLevelTerms(src: string): { sign: string; body: string }[] {
  const terms: { sign: string; body: string }[] = []
  let depth = 0
  let cur = ''
  let sign = '+'
  let started = false
  const push = () => {
    if (cur.trim() !== '') terms.push({ sign, body: cur.trim() })
    cur = ''
  }
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]
    if (ch === '(') depth++
    else if (ch === ')') depth--
    if (depth === 0 && (ch === '+' || ch === '-') && started) {
      const prev = src.slice(0, i).replace(/\s+$/, '')
      const lc = prev[prev.length - 1]
      if (lc !== undefined && !'+-*/%^<>=!&|?:,('.includes(lc)) {
        push()
        sign = ch
        continue
      }
    }
    if (ch !== ' ' || cur.length) cur += ch
    if (ch.trim() !== '') started = true
  }
  push()
  return terms
}

export function findMatchParen(v: string, idx: number): number {
  const ch = v[idx]
  if (ch === '(') {
    let d = 1
    for (let j = idx + 1; j < v.length; j++) {
      if (v[j] === '(') d++
      else if (v[j] === ')') {
        d--
        if (!d) return j
      }
    }
  } else if (ch === ')') {
    let d = 1
    for (let j = idx - 1; j >= 0; j--) {
      if (v[j] === ')') d++
      else if (v[j] === '(') {
        d--
        if (!d) return j
      }
    }
  }
  return -1
}

export function addIndentGuides(html: string): string {
  return html.replace(
    /(^|\n)( {2,})/g,
    (_m, nl, sp) =>
      nl + '<span class="ig">  </span>'.repeat(sp.length >> 1) + ' '.repeat(sp.length & 1),
  )
}

type Segment = { t: 'text'; s: string } | { t: 'group'; head: string; inner: string }

// head includes a preceding identifier ('sin(') for calls; an unbalanced '('
// is kept as plain text.
function parseSegments(body: string): Segment[] {
  const segs: Segment[] = []
  let cur = ''
  let i = 0
  while (i < body.length) {
    const ch = body[i]
    if (ch === '(') {
      let d = 1
      let j = i + 1
      while (j < body.length && d > 0) {
        if (body[j] === '(') d++
        else if (body[j] === ')') d--
        j++
      }
      if (d !== 0) {
        cur += ch
        i++
        continue
      }
      const m = /([A-Za-z_][A-Za-z0-9_]*)\s*$/.exec(cur)
      let head = '('
      let pre = cur
      if (m) {
        head = m[1] + '('
        pre = cur.slice(0, m.index)
      }
      if (pre) segs.push({ t: 'text', s: pre })
      segs.push({ t: 'group', head, inner: body.slice(i + 1, j - 1) })
      cur = ''
      i = j
    } else {
      cur += ch
      i++
    }
  }
  if (cur) segs.push({ t: 'text', s: cur })
  return segs
}

function groupNeedsBreak(inner: string): boolean {
  return splitTopLevelTerms(inner).length > 1 && inner.length > 16
}

function fmtBlock(src: string, depth: number): string {
  const pad = '  '.repeat(depth)
  const lines: string[] = []
  splitTopLevelTerms(src).forEach((t, ti) => {
    let line = pad + (ti === 0 ? (t.sign === '-' ? '-' : '') : t.sign)
    const segs = parseSegments(t.body)
    segs.forEach((sg) => {
      if (sg.t === 'text') {
        line += sg.s
      } else if (groupNeedsBreak(sg.inner)) {
        lines.push(line + sg.head)
        lines.push(fmtBlock(sg.inner, depth + 1))
        line = pad + ')'
        lines.push(line)
        line = pad // continuation for trailing text
      } else {
        line += sg.head + sg.inner + ')'
      }
    })
    if (line.trim() !== '') lines.push(line)
    else if (!segs.some((s) => s.t === 'group' && groupNeedsBreak(s.inner))) lines.push(line)
  })
  return lines.filter((l, i) => l.trim() !== '' || i === 0).join('\n')
}

/** Commas outside any parenthesis separate formulas (v0.10.0 §5). */
export function splitTopLevelFormulas(src: string): string[] {
  const out: string[] = []
  let depth = 0
  let start = 0
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]
    if (ch === '(') depth++
    else if (ch === ')') depth--
    else if (ch === ',' && depth === 0) {
      out.push(src.slice(start, i).trim())
      start = i + 1
    }
  }
  out.push(src.slice(start).trim())
  return out
}

// `z=` (or `z=y=`) at the head of a formula; `==` is a comparison, not this
const ASSIGN_HEAD = /^[A-Za-z_][A-Za-z0-9_]*\s*=(?!=)\s*/

/** The assignment stays on the first line, and the right side's terms are indented
    under it, so `z = a + b` is not read as `z = a` followed by `+ b`. */
function fmtFormula(src: string): string {
  let head = ''
  let rest = src
  for (let m = ASSIGN_HEAD.exec(rest); m; m = ASSIGN_HEAD.exec(rest)) {
    head += m[0].replace(/\s+/g, '')
    rest = rest.slice(m[0].length)
  }
  if (!head) return fmtBlock(rest, 0)
  const lines = fmtBlock(rest, 1).split('\n')
  lines[0] = head + lines[0].trimStart()
  return lines.join('\n')
}

export function formatFormula(src: string): string {
  if (!src?.trim()) return ''
  return splitTopLevelFormulas(src.trim()).map(fmtFormula).join(',\n')
}

export function unformatFormula(s: string): string {
  return s.replace(/\s+/g, '')
}

/** Both sides hold the same non-whitespace characters, so the caret is pinned
    to the Nth of them. */
export function remapCaret(from: string, to: string, index: number): number {
  let n = 0
  for (let i = 0; i < Math.min(index, from.length); i++) {
    if (!/\s/.test(from[i])) n++
  }
  if (n === 0) return 0
  let seen = 0
  for (let i = 0; i < to.length; i++) {
    if (/\s/.test(to[i])) continue
    if (++seen === n) return i + 1
  }
  return to.length
}

// ---- semantic highlighter ----
const HL_FUNCS = new Set(FN_TABLE.map((f) => f.name).concat(RAND_FNS))
const HL_CONSTS = new Set(Object.keys(CONSTS))
const OP_CHARS = '+-*/%^<>=!&|?:,'
const VAR_CLASS: Record<string, string> = {
  x: 'tk-wave',
  w: 'tk-wave',
  q: 'tk-spectrum',
  p: 'tk-phase',
  y: 'tk-shared',
  z: 'tk-shared',
  in: 'tk-shared',
}

/** `markParens`: source indices to spotlight (bracket match). */
export function highlightCode(
  s: string,
  space: FormulaSpace = 'spectrum',
  markParens?: Set<number>,
): string {
  let depth = 0
  let out = ''
  const maxDepth = 6
  let i = 0
  const esc = (str: string) =>
    str.replace(/[<>&]/g, (m) => (m === '<' ? '&lt;' : m === '>' ? '&gt;' : '&amp;'))
  const mp = (idx: number) => markParens?.has(idx)
  while (i < s.length) {
    const ch = s[i]
    if (ch === '(') {
      depth++
      out +=
        '<span class="p' +
        (((depth - 1) % maxDepth) + 1) +
        '">' +
        (mp(i) ? '<span class="mp">(</span>' : '(')
      i++
      continue
    }
    if (ch === ')') {
      if (depth > 0) {
        out += (mp(i) ? '<span class="mp">)</span>' : ')') + '</span>'
        depth--
      } else {
        out += '<span class="err">' + (mp(i) ? '<span class="mp">)</span>' : ')') + '</span>'
      }
      i++
      continue
    }
    if (/[0-9.]/.test(ch)) {
      let j = i
      while (j < s.length && /[0-9.]/.test(s[j])) j++
      out +=
        '<span class="tk-num" data-pos="' +
        i +
        '" data-len="' +
        (j - i) +
        '">' +
        s.slice(i, j) +
        '</span>'
      i = j
      continue
    }
    if (/[a-zA-Z_]/.test(ch)) {
      let j = i
      while (j < s.length && /[a-zA-Z0-9_]/.test(s[j])) j++
      const w = s.slice(i, j)
      const lw = w.toLowerCase()
      let cls = 'tk-id'
      if (VAR_CLASS[lw]) cls = SPACE_VARS[space].has(lw) ? VAR_CLASS[lw] : 'err'
      else if (HL_FUNCS.has(lw)) cls = 'tk-fn'
      else if (HL_CONSTS.has(lw)) cls = 'tk-const'
      out += '<span class="' + cls + '">' + w + '</span>'
      i = j
      continue
    }
    if (OP_CHARS.includes(ch)) {
      let j = i
      while (j < s.length && OP_CHARS.includes(s[j])) j++
      out += '<span class="tk-op">' + esc(s.slice(i, j)) + '</span>'
      i = j
      continue
    }
    out += esc(ch)
    i++
  }
  while (depth > 0) {
    out += '</span>'
    depth--
  }
  return out
}
