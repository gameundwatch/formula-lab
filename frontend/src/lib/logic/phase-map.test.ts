import { describe, expect, it } from 'vitest'
import { frameRowCenter, hslToRgb, phaseHue, phaseMapPixels } from './phase-map'

describe('phaseHue', () => {
  it('maps the wrapped range onto one turn of the wheel', () => {
    expect(phaseHue(-0.5)).toBe(0)
    expect(phaseHue(0)).toBe(180)
    expect(phaseHue(0.25)).toBe(270)
  })
  it('gives -0.5 and +0.5, the same phase, the same hue', () => {
    expect(phaseHue(0.5)).toBe(phaseHue(-0.5))
  })
  it('stays in [0, 360) outside the wrapped range', () => {
    expect(phaseHue(-1.25)).toBeCloseTo(90)
  })
})

describe('hslToRgb', () => {
  it('converts the primaries and grey', () => {
    expect(hslToRgb(0, 1, 0.5)).toEqual([255, 0, 0])
    expect(hslToRgb(120, 1, 0.5)).toEqual([0, 255, 0])
    expect(hslToRgb(240, 1, 0.5)).toEqual([0, 0, 255])
    expect(hslToRgb(42, 0, 0.5)).toEqual([128, 128, 128])
  })
})

describe('phaseMapPixels', () => {
  it('puts harmonic q in column q - 1 and frame f in row f', () => {
    const f0 = new Float32Array([Number.NaN, -0.5, Number.NaN])
    const f1 = new Float32Array([Number.NaN, Number.NaN, 0])
    const px = phaseMapPixels([f0, f1], 2, 1, 0.5)
    expect(px.length).toBe(2 * 2 * 4)
    // frame 0, harmonic 1: hue 0 (red), opaque
    expect([...px.slice(0, 4)]).toEqual([255, 0, 0, 255])
    // frame 0, harmonic 2: no phase, transparent
    expect(px[7]).toBe(0)
    // frame 1, harmonic 1: no phase
    expect(px[11]).toBe(0)
    // frame 1, harmonic 2: hue 180 (cyan)
    expect([...px.slice(12, 16)]).toEqual([0, 255, 255, 255])
  })
  it('leaves harmonics past the end of the frame transparent', () => {
    const px = phaseMapPixels([new Float32Array([Number.NaN, 0])], 4, 1, 0.5)
    expect(px[3]).toBe(255)
    expect([px[7], px[11], px[15]]).toEqual([0, 0, 0])
  })
})

describe('frameRowCenter', () => {
  it('is the middle of the frame row', () => {
    expect(frameRowCenter(0, 4, 100)).toBe(12.5)
    expect(frameRowCenter(3, 4, 100)).toBe(87.5)
  })
  it('clamps the position to the frames there are', () => {
    expect(frameRowCenter(9, 4, 100)).toBe(87.5)
    expect(frameRowCenter(-1, 4, 100)).toBe(12.5)
    expect(frameRowCenter(0, 0, 100)).toBe(0)
  })
})
