// Serum-compatible formula parser + compiler (tokenize -> parse -> codegen).
import type { CompiledFn, FormulaSpace } from '$lib/types'
import { CONSTS, FN_ARITY, FUNCS, RAND_FNS, SPACE_VARS, VFUNCS, varsFor } from './language'

export type Token = { t: 'num' | 'id' | 'op'; v: string }

export type AstNode =
  | { k: 'num'; v: number }
  | { k: 'var'; v: string }
  | { k: 'const'; v: string }
  | { k: 'rand'; f: string; site: number }
  | { k: 'call'; f: string; args: AstNode[] }
  | { k: 'vcall'; f: string; args: AstNode[] }
  | { k: 'un'; o: string; a: AstNode }
  | { k: 'tern'; c: AstNode; a: AstNode; b: AstNode }
  | { k: 'bin'; o: string; l: AstNode; r: AstNode }

export function tokenize(src: string): Token[] {
  const raw: Token[] = []
  let i = 0
  const push = (t: Token['t'], v: string) => raw.push({ t, v })
  while (i < src.length) {
    const c = src[i]
    if (/\s/.test(c)) {
      i++
      continue
    }
    if (/[0-9.]/.test(c)) {
      let j = i
      while (j < src.length && /[0-9.]/.test(src[j])) j++
      const num = src.slice(i, j)
      if ((num.match(/\./g) || []).length > 1) throw new Error('数値が不正です: ' + num)
      push('num', num)
      i = j
      continue
    }
    if (/[a-zA-Z_]/.test(c)) {
      let j = i
      while (j < src.length && /[a-zA-Z0-9_]/.test(src[j])) j++
      push('id', src.slice(i, j))
      i = j
      continue
    }
    const two = src.slice(i, i + 2)
    if (['||', '&&', '==', '!=', '<=', '>='].includes(two)) {
      push('op', two)
      i += 2
      continue
    }
    if ('+-*/%^<>!?:(),'.includes(c)) {
      push('op', c)
      i++
      continue
    }
    throw new Error('不明な文字: "' + c + '"')
  }
  // implicit multiplication: num/var/`)` followed by num/id/`(`
  const out: Token[] = []
  for (let k = 0; k < raw.length; k++) {
    const cur = raw[k]
    const prev = out[out.length - 1]
    if (prev) {
      const prevEnds = prev.t === 'num' || prev.t === 'id' || (prev.t === 'op' && prev.v === ')')
      const curStarts = cur.t === 'num' || cur.t === 'id' || (cur.t === 'op' && cur.v === '(')
      const prevIsFuncName =
        prev.t === 'id' &&
        (FUNCS[prev.v.toLowerCase()] !== undefined || VFUNCS[prev.v.toLowerCase()] !== undefined)
      const prevIsRand = prev.t === 'id' && RAND_FNS.includes(prev.v.toLowerCase())
      const callParen = (prevIsFuncName || prevIsRand) && cur.t === 'op' && cur.v === '('
      if (prevEnds && curStarts && !callParen) out.push({ t: 'op', v: '*' })
    }
    out.push(cur)
  }
  return out
}

export function parse(tokens: Token[], vars: Set<string> = SPACE_VARS.spectrum): AstNode {
  let p = 0
  let siteId = 0
  const peek = () => tokens[p]
  const eat = () => tokens[p++]
  const expect = (v: string) => {
    const t = eat()
    if (!t || t.v !== v) throw new Error('"' + v + '" が必要です')
  }
  function ternary(): AstNode {
    const c = or()
    if (peek() && peek().v === '?') {
      eat()
      const a = ternary()
      expect(':')
      const b = ternary()
      return { k: 'tern', c, a, b }
    }
    return c
  }
  function bin(next: () => AstNode, ops: string[]): () => AstNode {
    return () => {
      let l = next()
      while (peek() && peek().t === 'op' && ops.includes(peek().v)) {
        const o = eat().v
        const r = next()
        l = { k: 'bin', o, l, r }
      }
      return l
    }
  }
  const or = bin(() => and(), ['||'])
  function and(): AstNode {
    let l = eq()
    while (peek() && peek().v === '&&') {
      eat()
      const r = eq()
      l = { k: 'bin', o: '&&', l, r }
    }
    return l
  }
  const eq = bin(() => rel(), ['==', '!='])
  const rel = bin(() => add(), ['<', '>', '<=', '>='])
  const add = bin(() => mul(), ['+', '-'])
  const mul = bin(() => unary(), ['*', '/', '%'])
  function unary(): AstNode {
    const t = peek()
    if (t && t.t === 'op' && (t.v === '-' || t.v === '!')) {
      eat()
      return { k: 'un', o: t.v, a: unary() }
    }
    return powr()
  }
  function powr(): AstNode {
    const b = primary()
    if (peek() && peek().v === '^') {
      eat()
      const e = unary()
      return { k: 'bin', o: '^', l: b, r: e }
    }
    return b
  }
  function primary(): AstNode {
    const t = eat()
    if (!t) throw new Error('式が途中で終わっています')
    if (t.t === 'num') return { k: 'num', v: parseFloat(t.v) }
    if (t.t === 'op' && t.v === '(') {
      const e = ternary()
      expect(')')
      return e
    }
    if (t.t === 'id') {
      const name = t.v.toLowerCase()
      if (RAND_FNS.includes(name)) {
        if (peek() && peek().v === '(') {
          eat()
          expect(')')
        }
        return { k: 'rand', f: name, site: siteId++ }
      }
      if (VFUNCS[name]) {
        expect('(')
        const args = [ternary()]
        while (peek() && peek().v === ',') {
          eat()
          args.push(ternary())
        }
        expect(')')
        if (args.length < 1) throw new Error(name + '() は1個以上の引数が必要です')
        return { k: 'vcall', f: name, args }
      }
      if (FUNCS[name]) {
        expect('(')
        const args = [ternary()]
        while (peek() && peek().v === ',') {
          eat()
          args.push(ternary())
        }
        expect(')')
        const need = FN_ARITY[name]
        if (args.length !== need) throw new Error(name + '() の引数は' + need + '個です')
        return { k: 'call', f: name, args }
      }
      if (vars.has(name)) return { k: 'var', v: name }
      if (CONSTS[name]) return { k: 'const', v: name }
      throw new Error('未知の識別子: ' + t.v)
    }
    throw new Error('予期しないトークン: ' + t.v)
  }
  const ast = ternary()
  if (p < tokens.length) throw new Error('式の末尾に余分なトークンがあります: ' + tokens[p].v)
  return ast
}

export function gen(n: AstNode): string {
  switch (n.k) {
    case 'num':
      return '(' + n.v + ')'
    case 'var':
      return n.v === 'p' ? 'q' : n.v === 'in' ? 'IN' : n.v // p shares q's slot; `in` -> IN (reserved word)
    case 'const':
      return CONSTS[n.v]
    case 'rand':
      return 'R.' + n.f + '(' + n.site + ')'
    case 'call':
      return FUNCS[n.f] + '(' + n.args.map(gen).join(',') + ')'
    case 'vcall':
      return VFUNCS[n.f] + '([' + n.args.map(gen).join(',') + '])'
    case 'un':
      return n.o === '-' ? '(-' + gen(n.a) + ')' : '((' + gen(n.a) + ')===0?1:0)'
    case 'tern':
      return '((' + gen(n.c) + ')!==0?(' + gen(n.a) + '):(' + gen(n.b) + '))'
    case 'bin': {
      const l = gen(n.l)
      const r = gen(n.r)
      switch (n.o) {
        case '^':
          return 'Math.pow(' + l + ',' + r + ')'
        case '&&':
          return '(((' + l + ')!==0&&(' + r + ')!==0)?1:0)'
        case '||':
          return '(((' + l + ')!==0||(' + r + ')!==0)?1:0)'
        case '==':
          return '((' + l + ')===(' + r + ')?1:0)'
        case '!=':
          return '((' + l + ')!==(' + r + ')?1:0)'
        case '<':
        case '>':
        case '<=':
        case '>=':
          return '(((' + l + ')' + n.o + '(' + r + '))?1:0)'
        default:
          return '((' + l + ')' + n.o + '(' + r + '))'
      }
    }
  }
}

export interface Compiled {
  fn: CompiledFn
}

/**
 * Compile a formula in a given space. Variables outside that space are unknown
 * identifiers — the spaces are exclusive (ADR-0004), so nothing is bound to a
 * placeholder value behind the user's back.
 */
export function compile(
  src: string,
  opts: { space: FormulaSpace; isBase?: boolean } = { space: 'spectrum' },
): Compiled {
  const ast = parse(tokenize(src), varsFor(opts.space, opts.isBase))
  const body = 'return (' + gen(ast) + ');'
  // codegen: the body is built from a validated AST (whitelisted funcs/vars/ops),
  // not from raw user text. See issues.md ISSUE-003 (CSP / new Function).
  const fn = new Function('x', 'w', 'y', 'z', 'q', 'R', 'VF', 'IN', body) as CompiledFn
  return { fn }
}
