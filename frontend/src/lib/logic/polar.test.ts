import { describe, expect, it } from 'vitest'
import { polarAngle, polarPath, polarRadius, polarZeroRadius } from './polar'

describe('polarRadius', () => {
  it('puts 0 on the zero circle, +1 on the outer radius and -1 at the centre', () => {
    expect(polarRadius(0, 100)).toBe(polarZeroRadius(100))
    expect(polarRadius(1, 100)).toBe(100)
    expect(polarRadius(-1, 100)).toBe(0)
  })

  it('keeps a sample below -1 at the centre', () => {
    expect(polarRadius(-1.5, 100)).toBe(0)
  })
})

describe('polarAngle', () => {
  it('starts at 12 o’clock and runs clockwise on a y-down canvas', () => {
    const at = (t: number) => [Math.cos(polarAngle(t)), Math.sin(polarAngle(t))]
    const [x0, y0] = at(0)
    expect(x0).toBeCloseTo(0)
    expect(y0).toBeCloseTo(-1) // up
    const [x1, y1] = at(0.25)
    expect(x1).toBeCloseTo(1) // right
    expect(y1).toBeCloseTo(0)
  })
})

describe('polarPath', () => {
  it('draws a silent frame as the zero circle, closed', () => {
    const p = polarPath(new Float32Array(64), 16, 10, 20, 8)
    expect(p.length).toBe(17 * 2)
    for (let i = 0; i <= 16; i++) {
      expect(Math.hypot(p[i * 2] - 10, p[i * 2 + 1] - 20)).toBeCloseTo(4)
    }
    expect(p[32]).toBeCloseTo(p[0])
    expect(p[33]).toBeCloseTo(p[1])
  })

  it('swells where the cycle is high and shrinks where it is low', () => {
    const N = 256
    const sine = Float32Array.from({ length: N }, (_, n) => Math.sin((2 * Math.PI * n) / N))
    const p = polarPath(sine, 4, 0, 0, 100)
    // quarter cycle (+1): right on the outer radius; three quarters (-1): the centre
    expect(p[2]).toBeCloseTo(100)
    expect(p[3]).toBeCloseTo(0)
    expect(p[6]).toBeCloseTo(0)
    expect(p[7]).toBeCloseTo(0)
  })
})
