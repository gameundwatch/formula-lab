import { describe, expect, it } from 'vitest'
import { makeR } from '$lib/logic/dsp/rand'
import type { FormulaSpace } from '$lib/types'
import { getFormulaSpace, serumReadsDifferently, VF } from './language'
import { compile } from './parser'

const R = makeR(0xc0ffee)
function evalAt(
  src: string,
  vars: { x?: number; w?: number; y?: number; z?: number; q?: number; IN?: number } = {},
  space: FormulaSpace = 'spectrum',
) {
  const { fn } = compile(src, { space })
  const { x = 0, w = 0, y = 0, z = 0, q = 0, IN = 0 } = vars
  return fn(x, w, y, z, q, R, VF, IN)
}

describe('formula parser/compiler', () => {
  it('arithmetic + precedence', () => {
    expect(evalAt('2+3*4')).toBe(14)
    expect(evalAt('(2+3)*4')).toBe(20)
    expect(evalAt('2^3')).toBe(8)
    expect(evalAt('7%3')).toBe(1)
    // Serum 2's integer remainder of the rounded operands (v0.9.0 §2)
    expect(evalAt('7.4%3')).toBe(1) // 7 % 3
    expect(evalAt('7.6%3')).toBe(2) // 8 % 3, where a float remainder gives 1.6
    expect(evalAt('-1.7%2')).toBe(-1) // trunc(-1.2) = -1, the sign follows the dividend
    expect(evalAt('5%0.4')).toBe(0) // the divisor is at least 1
  })

  it('functions and constants', () => {
    expect(evalAt('sin(0)')).toBe(0)
    expect(evalAt('sqrt(9)')).toBe(3)
    expect(evalAt('pi')).toBeCloseTo(Math.PI, 12)
    expect(evalAt('max(1,5,3)')).toBe(5) // variadic
    expect(evalAt('log(100)')).toBe(2) // Serum log = base 10
  })

  it('implicit multiplication and variables', () => {
    expect(evalAt('2q', { q: 3 })).toBe(6)
    expect(evalAt('3x', { x: 2 }, 'wave')).toBe(6)
  })

  it('comparisons and ternary yield 1/0', () => {
    expect(evalAt('q==2', { q: 2 })).toBe(1)
    expect(evalAt('q==2', { q: 3 })).toBe(0)
    expect(evalAt('(q>1)?5:9', { q: 4 })).toBe(5)
  })

  it('rejects unknown identifiers and malformed input', () => {
    expect(() => compile('foo(1)')).toThrow()
    expect(() => compile('2+')).toThrow()
    expect(() => compile('(1+2')).toThrow()
  })
})

describe('getFormulaSpace', () => {
  it('reads the space out of the variable that names it', () => {
    expect(getFormulaSpace('sin(2*pi*x)')).toBe('wave')
    expect(getFormulaSpace('in*(1+2*w)')).toBe('wave')
    expect(getFormulaSpace('q==1')).toBe('spectrum')
    expect(getFormulaSpace('.005*p^2')).toBe('phase')
    // As in Serum 2 (v0.9.0 §4): case counts, and q wins over p
    expect(getFormulaSpace('Q==1')).toBeNull()
    expect(getFormulaSpace('(q==1)*p')).toBe('spectrum')
  })

  it('returns null when no variable names a space', () => {
    expect(getFormulaSpace('')).toBeNull()
    expect(getFormulaSpace('   ')).toBeNull()
    expect(getFormulaSpace('.25')).toBeNull()
    expect(getFormulaSpace('in*.5')).toBeNull()
    expect(getFormulaSpace('y*z')).toBeNull()
    expect(getFormulaSpace('sin(in*pi)')).toBeNull()
  })

  it('matches whole identifiers, not substrings', () => {
    expect(getFormulaSpace('pi*.5')).toBeNull() // not `p`
    expect(getFormulaSpace('exp(1)')).toBeNull() // not `x`
    expect(getFormulaSpace('pow(2,3)')).toBeNull() // not `w`
    expect(getFormulaSpace('max(1,2)')).toBeNull() // not `x`
  })

  it('resolves a mixed formula in one fixed order: q, then p, then x/w (as Serum 2)', () => {
    expect(getFormulaSpace('q*p')).toBe('spectrum')
    expect(getFormulaSpace('in*q*x')).toBe('spectrum')
    expect(getFormulaSpace('p+x')).toBe('phase')
  })
})

describe('variable spaces are exclusive', () => {
  it('rejects a variable belonging to another space', () => {
    expect(() => compile('in*x', { space: 'spectrum' })).toThrow()
    expect(() => compile('in*w', { space: 'phase' })).toThrow()
    expect(() => compile('in*q', { space: 'wave' })).toThrow()
    expect(() => compile('in*q', { space: 'phase' })).toThrow()
    expect(() => compile('in*p', { space: 'wave' })).toThrow()
    expect(() => compile('in*p', { space: 'spectrum' })).toThrow()
  })

  it('accepts the shared variables in every space', () => {
    expect(() => compile('in*y*z', { space: 'wave' })).not.toThrow()
    expect(() => compile('in*y*z', { space: 'spectrum' })).not.toThrow()
    expect(() => compile('in*y*z', { space: 'phase' })).not.toThrow()
  })

  it('accepts each space its own variables', () => {
    expect(() => compile('x+w', { space: 'wave' })).not.toThrow()
    expect(() => compile('1/q', { space: 'spectrum' })).not.toThrow()
    expect(() => compile('p*.01', { space: 'phase' })).not.toThrow()
  })

  it('denies `in` to Base — Base has no incoming signal', () => {
    expect(() => compile('in*2', { space: 'wave', isBase: true })).toThrow()
    expect(() => compile('in*2', { space: 'spectrum', isBase: true })).toThrow()
    expect(() => compile('x*2', { space: 'wave', isBase: true })).not.toThrow()
  })
})

describe('serumReadsDifferently', () => {
  it('is empty when Serum reads the formula the same way', () => {
    expect(serumReadsDifferently('sin(2*pi*x)')).toEqual([])
    expect(serumReadsDifferently('sqrt(q)*exp(-q)')).toEqual([])
    expect(serumReadsDifferently('rint(in*4)/4+asin(in)')).toEqual([])
  })

  it('says when a name counts as `in` in Serum', () => {
    expect(serumReadsDifferently('min(x,z)')).toEqual(['Serum counts "min" as the variable in'])
  })

  it('says when the letters give Serum another mode', () => {
    expect(serumReadsDifferently('pow(x,2)')).toEqual([
      'Serum reads this as a phase formula (it counts the letters in "pow")',
    ])
  })
})
