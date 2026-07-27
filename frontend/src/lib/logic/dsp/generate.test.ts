import { describe, expect, it } from 'vitest'
import type { Stage } from '$lib/types'
import { generate } from './generate'

// Behaviour of the space model (ADR-0004). DSP fidelity itself is locked by
// generate.parity.test.ts — this file only pins down which branch runs.

const OPTS = { seed: 0xc0ffee, frameCount: 4 }
const BASE = 'q==1' // one harmonic, sine basis: buf[n] = sin(2*pi*n/N)

const run = (type: Stage['type'], src: string) =>
  generate(BASE, [{ type, src, isMuted: false }], OPTS)

describe('generate dispatches on Stage.type, not on the formula text', () => {
  it('runs a space-less formula the way the recorded type says', () => {
    // `.25` names no space (getFormulaSpace -> null), so only the type decides:
    // as a wave stage it is a DC constant, as a phase stage it rotates every
    // harmonic by a quarter cycle (sine -> cosine).
    const wave = run('wave', '.25').table[0]
    const phase = run('phase', '.25').table[0]

    expect(wave[0]).toBeCloseTo(wave[1024], 6) // constant across the frame
    expect(phase[0]).toBeCloseTo(1, 3) // cos(0)
    expect(phase[1024]).toBeCloseTo(-1, 3) // cos(pi)
  })

  it('separates the time domain from the FFT-bin domain for the same text', () => {
    // `sin(in*pi)` also names no space; wave maps samples, spectrum maps magnitudes
    expect(run('wave', 'sin(in*pi)').table[0]).not.toEqual(
      run('spectrum', 'sin(in*pi)').table[0],
    )
  })

  it('reports the stage position when the formula contradicts its type', () => {
    // the state a badge cycle can produce, and which is accepted as an error
    expect(() => run('wave', '1/q')).toThrow(/Stage 1/)
    expect(() => run('spectrum', 'in*x')).toThrow(/Stage 1/)
  })

  it('rejects `in` in Base', () => {
    expect(() => generate('in*2', [], OPTS)).toThrow(/Base/)
  })
})
