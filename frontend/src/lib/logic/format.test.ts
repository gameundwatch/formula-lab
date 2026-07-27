import { describe, expect, it } from 'vitest'
import {
  findMatchParen,
  formatFormula,
  highlightCode,
  remapCaret,
  splitTopLevelTerms,
  unformatFormula,
} from './format'

const DEF =
  '(q==1)+(q==2)*.7+((q%5==0)*(5/q)^.4+(q%6==0)*(6/q)^.4)*1.3*(.4+.6*(.5+.5*sin(2*pi*y+q*3))^2)'

describe('format / unformat', () => {
  it('round-trips: unformat(format(src)) strips back to canonical', () => {
    expect(unformatFormula(formatFormula(DEF))).toBe(DEF.replace(/\s+/g, ''))
    expect(unformatFormula(formatFormula('sin(2*pi*x)'))).toBe('sin(2*pi*x)')
  })
  it('empty input formats to empty', () => {
    expect(formatFormula('   ')).toBe('')
  })
})

describe('splitTopLevelTerms', () => {
  it('splits top-level +/- but not inside parens', () => {
    const terms = splitTopLevelTerms('a+b-(c+d)')
    expect(terms.map((t) => t.sign + t.body)).toEqual(['+a', '+b', '-(c+d)'])
  })
  it('keeps a leading unary minus inside the first term body (sign stays +)', () => {
    // faithful to origin: the leading '-' is part of the body, not a term sign
    expect(splitTopLevelTerms('-a+b')).toEqual([
      { sign: '+', body: '-a' },
      { sign: '+', body: 'b' },
    ])
  })
})

describe('findMatchParen', () => {
  it('matches forward and backward', () => {
    const v = 'sin(a+(b))'
    expect(findMatchParen(v, 3)).toBe(9) // '(' after sin -> last ')'
    expect(findMatchParen(v, 9)).toBe(3) // backward
    expect(findMatchParen(v, 0)).toBe(-1) // not a paren
  })
})

describe('highlightCode', () => {
  it('classifies vars, funcs, numbers and flags unmatched )', () => {
    const html = highlightCode('sin(q)*2', 'spectrum')
    expect(html).toContain('class="tk-fn">sin')
    expect(html).toContain('class="tk-spectrum">q')
    expect(html).toContain('tk-num')
    expect(highlightCode(')', 'spectrum')).toContain('class="err"')
  })

  it('colours variables by space and marks the ones another space claims', () => {
    expect(highlightCode('in*x', 'wave')).toContain('class="tk-wave">x')
    expect(highlightCode('in*x', 'spectrum')).toContain('class="err">x')
    expect(highlightCode('in*p', 'phase')).toContain('class="tk-phase">p')
    expect(highlightCode('in*y', 'wave')).toContain('class="tk-shared">y')
  })
})

describe('remapCaret', () => {
  const one = '(q==1)+(q==2)*.7'
  const many = formatFormula(one) // '(q==1)\n+(q==2)*.7'

  it('keeps the caret on the same character when a row expands', () => {
    // caret right after the '+' (index 7 of the one-liner) -> after the '+' of line 2
    expect(one.slice(0, 7)).toBe('(q==1)+')
    expect(many.slice(0, remapCaret(one, many, 7))).toBe('(q==1)\n+')
  })

  it('round-trips back when the row collapses', () => {
    const open = remapCaret(one, many, 12)
    expect(remapCaret(many, one, open)).toBe(12)
  })

  it('clamps at both ends', () => {
    expect(remapCaret(one, many, 0)).toBe(0)
    expect(remapCaret(one, many, 999)).toBe(many.length)
  })

  it('skips whitespace when counting', () => {
    // an indented line: the caret lands after the character, not after the indent
    const src = 'a+(bb+cc+dddddddddddd)'
    const fmt = formatFormula(src)
    expect(fmt).toContain('\n  ')
    expect(fmt[remapCaret(src, fmt, 4) - 1]).toBe('b')
  })
})
