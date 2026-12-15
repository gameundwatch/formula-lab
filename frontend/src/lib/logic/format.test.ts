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
    const src = 'a+(bb+cc+dddddddddddd)'
    const fmt = formatFormula(src)
    expect(fmt).toContain('\n  ')
    expect(fmt[remapCaret(src, fmt, 4) - 1]).toBe('b')
  })
})

describe('formatFormula with = and commas (v0.10.0)', () => {
  it('keeps the assignment on the first line and indents the right side under it', () => {
    expect(
      formatFormula('z=(q==1)?0.75:0+((rint(z*512)==q)?0.03125:0)+((rint(z*256)==q)?0.0625:0)'),
    ).toBe('z=(q==1)?0.75:0\n  +((rint(z*512)==q)?0.03125:0)\n  +((rint(z*256)==q)?0.0625:0)')
    expect(formatFormula('z = y = x + 1')).toBe('z=y=x\n  +1')
  })

  it('does not take a comparison for an assignment', () => {
    expect(formatFormula('x<=1')).toBe('x<=1')
    expect(formatFormula('q==1')).toBe('q==1')
  })

  it('puts each top-level formula on its own line', () => {
    expect(formatFormula('y=0, x+sin(x*pi)')).toBe('y=0,\nx\n+sin(x*pi)')
    expect(formatFormula('max(1,2)+x')).toBe('max(1,2)\n+x')
  })

  it('round-trips', () => {
    for (const src of ['z=(q==1)?0.75:0+(q==2)*0.5', 'y=0,x+sin(x*pi)', 'z=y=x+1']) {
      expect(unformatFormula(formatFormula(src))).toBe(src)
    }
  })
})
