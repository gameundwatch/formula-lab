import { describe, expect, it } from 'vitest'
import type { Stage } from '$lib/types'
import { frameVars, generate } from './generate'

const OPTS = { seed: 0xc0ffee, frameCount: 4 }
const BASE = 'q==1' // one harmonic, sine basis: buf[n] = sin(2*pi*n/N)

const run = (type: Stage['type'], src: string) =>
  generate(BASE, [{ type, src, isMuted: false }], OPTS)

describe('generate dispatches on Stage.type, not on the formula text', () => {
  it('runs a space-less formula the way the recorded type says', () => {
    const wave = run('wave', '.25').table[0]
    const phase = run('phase', '.25').table[0]

    expect(wave[0]).toBeCloseTo(wave[1024], 6) // constant across the frame
    expect(phase[0]).toBeCloseTo(1, 3) // cos(0)
    expect(phase[1024]).toBeCloseTo(-1, 3) // cos(pi)
  })

  it('separates the time domain from the FFT-bin domain for the same text', () => {
    expect(run('wave', 'sin(in*pi)').table[0]).not.toEqual(run('spectrum', 'sin(in*pi)').table[0])
  })

  it('reports the stage position when the formula contradicts its type', () => {
    expect(() => run('wave', '1/q')).toThrow(/Stage 1/)
    expect(() => run('spectrum', 'in*x')).toThrow(/Stage 1/)
  })

  it('rejects `in` in Base', () => {
    expect(() => generate('in*2', [], OPTS)).toThrow(/Base/)
  })
})

// Serum 2's frame variables, as the static analysis read them (docs/milestones/v0.9.0.md §1):
// Wave and Phase z = f/255, y = 2f/255 - 1; Spectrum z = f/256, y = 2f/256 - 1, over 256 frames.
describe('frameVars — Serum 2 at 256 frames', () => {
  const F = 256
  const close = (a: number, b: number) => expect(a).toBeCloseTo(b, 6)
  it('Wave and Phase run z 0..1 and y -1..1, dividing by 255', () => {
    for (const space of ['wave', 'phase'] as const) {
      for (const f of [0, 1, 128, 255]) {
        const { y, z } = frameVars(space, f, F)
        close(z, f / 255)
        close(y, (2 * f) / 255 - 1)
      }
    }
  })
  it('Spectrum divides by 256, so the last frame stops short of 1', () => {
    for (const f of [0, 1, 128, 255]) {
      const { y, z } = frameVars('spectrum', f, F)
      close(z, f / 256)
      close(y, (2 * f) / 256 - 1)
    }
    expect(frameVars('spectrum', 255, F).z).toBeLessThan(1)
  })
})
