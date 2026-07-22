import { describe, expect, it } from 'vitest'
import { makeR } from '$lib/logic/dsp/rand'
import { VF } from './language'
import { compile } from './parser'

const R = makeR(0xc0ffee)
// evaluate a base-mode formula at given variable values
function evalAt(
  src: string,
  vars: { x?: number; w?: number; y?: number; z?: number; q?: number; IN?: number } = {},
) {
  const { fn } = compile(src)
  const { x = 0, w = 0, y = 0, z = 0, q = 0, IN = 0 } = vars
  return fn(x, w, y, z, q, R, VF, IN)
}

describe('formula parser/compiler', () => {
  it('arithmetic + precedence', () => {
    expect(evalAt('2+3*4')).toBe(14)
    expect(evalAt('(2+3)*4')).toBe(20)
    expect(evalAt('2^3')).toBe(8)
    expect(evalAt('7%3')).toBe(1)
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
    expect(evalAt('3x', { x: 2 })).toBe(6)
  })

  it('comparisons and ternary yield 1/0', () => {
    expect(evalAt('q==2', { q: 2 })).toBe(1)
    expect(evalAt('q==2', { q: 3 })).toBe(0)
    expect(evalAt('(q>1)?5:9', { q: 4 })).toBe(5)
  })

  it('spectral detection via q/p', () => {
    expect(compile('sin(2*pi*x)').spectral).toBe(false)
    expect(compile('q==1').spectral).toBe(true)
  })

  it('rejects unknown identifiers and malformed input', () => {
    expect(() => compile('foo(1)')).toThrow()
    expect(() => compile('2+')).toThrow()
    expect(() => compile('(1+2')).toThrow()
  })
})
