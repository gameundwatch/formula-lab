import { describe, expect, it } from 'vitest'
import { intervalOf } from './interval'

describe('intervalOf', () => {
  it('names the fundamental R and its other octaves 8va', () => {
    expect(intervalOf(1)).toEqual({ name: 'R', octaves: 0, cents: 0, label: 'R' })
    for (const q of [2, 4, 8, 16, 1024]) expect(intervalOf(q).label).toBe('8va')
    expect(intervalOf(8).octaves).toBe(3)
  })

  it('drops the octaves from the name', () => {
    expect(intervalOf(3)).toEqual({ name: 'P5', octaves: 1, cents: 2, label: 'P5' })
    expect(intervalOf(6)).toEqual({ name: 'P5', octaves: 2, cents: 2, label: 'P5' })
  })

  it('marks a harmonic 10 cents or more off equal temperament', () => {
    expect(intervalOf(5)).toMatchObject({ name: 'M3', cents: -14, label: 'M3−' })
    expect(intervalOf(7)).toMatchObject({ name: 'm7', cents: -31, label: 'm7−' })
    expect(intervalOf(9)).toMatchObject({ name: 'M2', cents: 4, label: 'M2' })
    expect(intervalOf(11)).toMatchObject({ name: 'TT', cents: -49, label: 'TT−' })
    expect(intervalOf(13)).toMatchObject({ name: 'm6', cents: 41, label: 'm6+' })
    expect(intervalOf(15)).toMatchObject({ name: 'M7', cents: -12, label: 'M7−' })
    expect(intervalOf(17)).toMatchObject({ name: 'm2', cents: 5, label: 'm2' })
  })

  it('carries a harmonic just under an octave up to 8va', () => {
    // 63 is 1173 cents above its octave base: nearer the next octave than the M7
    expect(intervalOf(63)).toMatchObject({ name: '8va', octaves: 6, cents: -27, label: '8va−' })
  })

  it('keeps every deviation within half a semitone', () => {
    for (let q = 1; q <= 1024; q++) expect(Math.abs(intervalOf(q).cents)).toBeLessThanOrEqual(50)
  })
})
