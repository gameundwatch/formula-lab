import { describe, expect, it } from 'vitest'
import { AMP_MAP_CURVE, ampMapLevels } from './amp-map'
import { BINS } from './constants'

function spectrum(values: Record<number, number>): Float32Array {
  const mag = new Float32Array(BINS + 1)
  for (const [q, v] of Object.entries(values)) mag[Number(q)] = v
  return mag
}

describe('ampMapLevels', () => {
  it('gives one row per frame and one level per shown harmonic', () => {
    const levels = ampMapLevels([spectrum({ 1: 1 }), spectrum({ 2: 1 }), spectrum({})], 64)
    expect(levels).toHaveLength(3)
    for (const row of levels) expect(row).toHaveLength(64)
  })

  it('scales every frame by the loudest harmonic of the whole table', () => {
    const [loud, quiet] = ampMapLevels([spectrum({ 1: 0.8 }), spectrum({ 1: 0.2, 3: 0.4 })], 64)
    expect(loud[0]).toBe(1)
    expect(quiet[0]).toBeCloseTo(0.25 ** AMP_MAP_CURVE, 6)
    expect(quiet[2]).toBeCloseTo(0.5 ** AMP_MAP_CURVE, 6)
    expect(quiet[1]).toBe(0)
  })

  it('takes the peak from the shown harmonics only', () => {
    // harmonic 100 is out of view, so harmonic 2 is the loudest shown
    const [row] = ampMapLevels([spectrum({ 2: 0.1, 100: 1 })], 64)
    expect(row[1]).toBe(1)
  })

  it('gives zeros for a silent table rather than dividing by zero', () => {
    const [row] = ampMapLevels([spectrum({})], 64)
    expect(Array.from(row).every((v) => v === 0)).toBe(true)
  })

  it('reads the sign of a magnitude away', () => {
    const [row] = ampMapLevels([spectrum({ 1: -0.5, 2: 0.25 })], 64)
    expect(row[0]).toBe(1)
    expect(row[1]).toBeCloseTo(0.5 ** AMP_MAP_CURVE, 6)
  })

  it('shows no more harmonics than there are bins', () => {
    const [row] = ampMapLevels([spectrum({ 1: 1 })], BINS * 2)
    expect(row).toHaveLength(BINS)
  })

  it('gives nothing for a table with no frames', () => {
    expect(ampMapLevels([], 64)).toEqual([])
  })
})
