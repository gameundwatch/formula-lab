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
  | { k: 'assign'; v: string; a: AstNode }
  | { k: 'seq'; items: AstNode[] }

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
      if ((num.match(/\./g) || []).length > 1) throw new Error('Invalid number: ' + num)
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
    // a lone `=` is assignment; `==` `<=` `>=` `!=` were taken just above
    if ('+-*/%^<>!?:(),='.includes(c)) {
      push('op', c)
      i++
      continue
    }
    throw new Error('Unknown character: "' + c + '"')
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
    if (!t || t.v !== v) throw new Error('Expected "' + v + '"')
  }
  // Assignment, as in Serum 2's muParser (v0.10.0 §1, §4): the lowest precedence,
  // right-associative, and only a variable of the formula's space on the left. The
  // value is the right side's; the variable is not written (§2).
  function assign(): AstNode {
    const l = ternary()
    if (peek()?.v !== '=') return l
    eat()
    if (l.k !== 'var')
      throw new Error(
        l.k === 'const' ? 'Cannot assign to ' + l.v : 'Only a variable can be assigned to',
      )
    return { k: 'assign', v: l.v, a: assign() }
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
    if (!t) throw new Error('Unexpected end of formula')
    if (t.t === 'num') return { k: 'num', v: parseFloat(t.v) }
    if (t.t === 'op' && t.v === '(') {
      const e = assign()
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
        const args = [assign()]
        while (peek() && peek().v === ',') {
          eat()
          args.push(assign())
        }
        expect(')')
        if (args.length < 1) throw new Error(name + '() needs at least one argument')
        return { k: 'vcall', f: name, args }
      }
      if (FUNCS[name]) {
        expect('(')
        const args = [assign()]
        while (peek() && peek().v === ',') {
          eat()
          args.push(assign())
        }
        expect(')')
        const need = FN_ARITY[name]
        if (args.length !== need)
          throw new Error(name + '() takes ' + need + ' argument' + (need === 1 ? '' : 's'))
        return { k: 'call', f: name, args }
      }
      if (vars.has(name)) return { k: 'var', v: name }
      if (CONSTS[name]) return { k: 'const', v: name }
      throw new Error('Unknown identifier: ' + t.v)
    }
    throw new Error('Unexpected token: ' + t.v)
  }
  // Top-level commas separate formulas; the last one gives the value (v0.10.0 §5)
  const items = [assign()]
  while (peek() && peek().v === ',') {
    eat()
    items.push(assign())
  }
  const ast: AstNode = items.length === 1 ? items[0] : { k: 'seq', items }
  if (p < tokens.length) throw new Error('Extra token after the end of the formula: ' + tokens[p].v)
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
    case 'assign':
      return gen(n.a)
    case 'seq':
      // only the last formula reaches the output: the others assign nothing (§2)
      return gen(n.items[n.items.length - 1])
    case 'tern':
      return '((' + gen(n.c) + ')!==0?(' + gen(n.a) + '):(' + gen(n.b) + '))'
    case 'bin': {
      const l = gen(n.l)
      const r = gen(n.r)
      switch (n.o) {
        case '^':
          return 'Math.pow(' + l + ',' + r + ')'
        case '%':
          return 'VF.mod(' + l + ',' + r + ')'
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

/** Variables outside `space` are unknown identifiers, not placeholder values. */
export function compile(
  src: string,
  opts: { space: FormulaSpace; isBase?: boolean } = { space: 'spectrum' },
): Compiled {
  const ast = parse(tokenize(src), varsFor(opts.space, opts.isBase))
  const body = 'return (' + gen(ast) + ');'
  // the body is built from a validated AST (whitelisted funcs/vars/ops), never
  // from raw user text
  const fn = new Function('x', 'w', 'y', 'z', 'q', 'R', 'VF', 'IN', body) as CompiledFn
  return { fn }
}
