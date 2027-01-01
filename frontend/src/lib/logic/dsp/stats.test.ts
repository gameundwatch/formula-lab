import { describe, expect, it } from 'vitest'
import { N } from './constants'
import { waveformStats } from './stats'

const frame = (fn: (x: number) => number) => {
  const buf = new Float32Array(N)
  for (let i = 0; i < N; i++) buf[i] = fn(i / N)
  return buf
}
const sine = frame((x) => Math.sin(2 * Math.PI * x))

describe('waveformStats', () => {
  it('measures a sine: peak 1, RMS 1/√2, crest 3.01 dB, no DC, no delta on the first frame', () => {
    const s = waveformStats([sine])
    expect(s.peak[0]).toBeCloseTo(1, 6)
    expect(s.rms[0]).toBeCloseTo(Math.SQRT1_2, 6)
    expect(s.crest[0]).toBeCloseTo(3.0103, 3)
    expect(s.dc[0]).toBeCloseTo(0, 6)
    expect(Number.isNaN(s.delta[0])).toBe(true)
  })

  it('reads the DC offset with its sign', () => {
    const s = waveformStats([frame((x) => Math.sin(2 * Math.PI * x) - 0.25)])
    expect(s.dc[0]).toBeCloseTo(-0.25, 6)
  })

  it('measures the step where the cycle loops', () => {
    // a rising ramp from -1 to just under 1 jumps by almost 2 at the loop
    const saw = frame((x) => 2 * x - 1)
    expect(waveformStats([saw]).edge[0]).toBeCloseTo(2 - 2 / N, 6)
    expect(waveformStats([sine]).edge[0]).toBeLessThan(0.01)
  })

  it('tells a polarity flip apart from a level change', () => {
    const flipped = frame((x) => -Math.sin(2 * Math.PI * x))
    const s = waveformStats([sine, flipped, flipped])
    // the same loudness every frame
    expect(s.rms[1]).toBeCloseTo(s.rms[0], 6)
    // the flip changes the shape by twice the RMS; an unchanged frame not at all
    expect(s.delta[1]).toBeCloseTo(2 * Math.SQRT1_2, 6)
    expect(s.delta[2]).toBe(0)
  })

  it('gives no crest for a silent frame', () => {
    const s = waveformStats([new Float32Array(N)])
    expect(s.peak[0]).toBe(0)
    expect(Number.isNaN(s.crest[0])).toBe(true)
  })

  it('gives empty series for an empty table', () => {
    expect(waveformStats([]).peak.length).toBe(0)
  })
})
