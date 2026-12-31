import { describe, expect, it } from 'vitest'
import { BINS } from './constants'
import { contourOf, contourOfTable, oddShare } from './contour'

/** A magnitude array (index 0 unused) with `amp(q)` at each harmonic. */
function spectrum(amp: (q: number) => number): Float32Array {
  const mag = new Float32Array(BINS + 1)
  for (let q = 1; q <= BINS; q++) mag[q] = amp(q)
  return mag
}

describe('contourOf', () => {
  it('puts a sine at harmonic 1 with no spread and no even energy', () => {
    const p = contourOf(spectrum((q) => (q === 1 ? 1 : 0)))
    expect(p.centroid).toBe(1)
    expect(p.spread).toBe(0)
    expect(p.oddEven).toBe(Number.POSITIVE_INFINITY)
  })

  it('gives a saw (1/q) an odd/even ratio of 3', () => {
    // sum over odd q of 1/q^2 = pi^2/8, over even q = pi^2/24
    const p = contourOf(spectrum((q) => 1 / q))
    expect(p.oddEven).toBeCloseTo(3, 2)
    // centroid = BINS / H(BINS)
    let harmonic = 0
    for (let q = 1; q <= BINS; q++) harmonic += 1 / q
    expect(p.centroid).toBeCloseTo(BINS / harmonic, 3)
  })

  it('gives a square (odd 1/q) no even energy', () => {
    const p = contourOf(spectrum((q) => (q % 2 ? 1 / q : 0)))
    expect(p.oddEven).toBe(Number.POSITIVE_INFINITY)
    expect(oddShare(p.oddEven)).toBe(1)
  })

  it('measures centroid and spread of two equal harmonics', () => {
    const p = contourOf(spectrum((q) => (q === 2 || q === 4 ? 0.5 : 0)))
    expect(p.centroid).toBeCloseTo(3, 6)
    expect(p.spread).toBeCloseTo(1, 6)
    expect(p.oddEven).toBe(0)
  })

  it('returns NaN for a silent frame', () => {
    const p = contourOf(new Float32Array(BINS + 1))
    expect(p.centroid).toBeNaN()
    expect(p.spread).toBeNaN()
    expect(p.oddEven).toBeNaN()
  })

  it('ignores the sign of a magnitude', () => {
    expect(contourOf(spectrum((q) => (q === 3 ? -1 : 0))).centroid).toBe(3)
  })
})

describe('contourOfTable', () => {
  it('keeps frame order', () => {
    const pts = contourOfTable([
      spectrum((q) => (q === 1 ? 1 : 0)),
      spectrum((q) => (q === 5 ? 1 : 0)),
    ])
    expect(pts.map((p) => p.centroid)).toEqual([1, 5])
  })
})

describe('oddShare', () => {
  it('maps the ratio onto [0, 1]', () => {
    expect(oddShare(0)).toBe(0)
    expect(oddShare(1)).toBe(0.5)
    expect(oddShare(3)).toBe(0.75)
    expect(oddShare(Number.POSITIVE_INFINITY)).toBe(1)
    expect(oddShare(Number.NaN)).toBeNaN()
  })
})
