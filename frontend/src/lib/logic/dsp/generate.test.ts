import { describe, expect, it } from 'vitest'
import type { Stage } from '$lib/types'
import { frameVars, generate, PHASE_MIN_REL_MAGNITUDE } from './generate'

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

// Serum 2's frame variables, as the static analysis read them (match-frame-variables in
// docs/gapple/features.yaml):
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

describe('q runs 1..1024, as in Serum 2 (v0.9.0 §5)', () => {
  it('reaches harmonic 1024 in a spectral base', () => {
    const wt = generate('(q==700)', [], { seed: 1, frameCount: 1 })
    expect(wt.spectra[0].length).toBe(1025)
    expect(wt.spectra[0][700]).toBeGreaterThan(0.9)
  })

  it('scales the half-rate bin once in a Spectrum stage', () => {
    // a fundamental plus a half-rate cosine; doubling every bin keeps their ratio, so the
    // shape after the final normalisation must not change
    const src = 'sin(pi*x)+cos(pi*x*1024)'
    const opts = { seed: 1, frameCount: 1 }
    const plain = generate(src, [], opts).table[0]
    const doubled = generate(src, [{ type: 'spectrum', src: 'in*2', isMuted: false }], opts)
      .table[0]
    for (const n of [0, 1, 256, 1023]) expect(doubled[n]).toBeCloseTo(plain[n], 4)
  })
})

// v0.9.0 §6: each formula's output mode, and the Phase stage setting the phase.
describe('output modes', () => {
  const opts = { seed: 1, frameCount: 2 }
  const peak = (t: Float32Array[]) => Math.max(...t.map((a) => Math.max(...a.map(Math.abs))))

  it('Out normalises by default, and a Clamp Out keeps values inside -1..1 as they are', () => {
    const half = '0.5*sin(pi*x)'
    expect(peak(generate(half, [], { ...opts, output: { base: 'raw' } }).table)).toBeCloseTo(1, 5)
    const clamped = generate(half, [], { ...opts, output: { base: 'raw', out: 'clamp' } })
    expect(peak(clamped.table)).toBeCloseTo(0.5, 5)
  })

  it('clamps a waveform to -1..1 like Serum 2', () => {
    const t = generate('3*sin(pi*x)', [], {
      ...opts,
      output: { base: 'clamp', out: 'clamp' },
    }).table
    expect(peak(t)).toBeCloseTo(1, 5)
    expect(t[0].filter((v) => Math.abs(v) === 1).length).toBeGreaterThan(100) // flattened tops
  })

  it('clamps a Spectrum stage to 0..1, so a negative magnitude goes to 0', () => {
    const base = '(q==1)+(q==2)'
    const chain = [
      { type: 'spectrum' as const, src: '-in', isMuted: false, output: 'clamp' as const },
    ]
    const t = generate(base, chain, opts).table
    expect(peak(t)).toBeLessThan(1e-6)
  })

  it('a Phase stage sets the phase: `in` keeps it and `0` puts every harmonic at sine phase', () => {
    const base = 'sin(pi*x+1)+0.5*sin(2*pi*x+2)'
    const plain = generate(base, [], opts).table[0]
    const keep = generate(base, [{ type: 'phase', src: 'in', isMuted: false }], opts).table[0]
    for (const n of [0, 300, 1500]) expect(keep[n]).toBeCloseTo(plain[n], 4)
    const zero = generate(base, [{ type: 'phase', src: '0', isMuted: false }], opts).table[0]
    expect(zero[0]).toBeCloseTo(0, 5) // sines all start at 0 at the frame start (x = -1)
  })
})

// show-output-phase: `phases` is the phase of what comes out, not a Phase stage's values.
describe('output phase', () => {
  const opts = { seed: 7, frameCount: 4 }
  // distance on the circle of one cycle, so 0.4999 and -0.5 count as equal
  const turn = (a: number, b: number) => {
    const d = a - b
    return Math.abs(d - Math.round(d))
  }

  it('is there without a Phase stage, in cycles with the sine basis', () => {
    const sine = generate('q==1', [], opts).phases[0]
    expect(turn(sine[1], 0)).toBeLessThan(1e-4)
    const neg = generate('sin(pi*x)', [], opts).phases[0] // x = -1..1, so this is -sin
    expect(turn(neg[1], 0.5)).toBeLessThan(1e-4)
  })

  it('equals the last Phase stage values, modulo one cycle, when nothing comes after it', () => {
    const wt = generate('q<=8', [{ type: 'phase', src: '0.37*p+0.6*z-0.2', isMuted: false }], opts)
    for (let f = 0; f < opts.frameCount; f++) {
      const z = frameVars('phase', f, opts.frameCount).z
      for (let q = 1; q <= 8; q++)
        expect(turn(wt.phases[f][q], 0.37 * q + 0.6 * z - 0.2)).toBeLessThan(1e-4)
    }
  })

  it('wraps to [-0.5, 0.5)', () => {
    const wt = generate('1/q', [{ type: 'phase', src: 'p*0.11', isMuted: false }], opts)
    for (const ph of wt.phases)
      for (let q = 1; q < ph.length; q++)
        if (!Number.isNaN(ph[q])) {
          expect(ph[q]).toBeGreaterThanOrEqual(-0.5)
          expect(ph[q]).toBeLessThan(0.5)
        }
  })

  it('is NaN for a harmonic quiet relative to the loudest one in its frame', () => {
    const r = PHASE_MIN_REL_MAGNITUDE
    const quiet = generate(`(q==1)+${r / 10}*(q==2)`, [], opts).phases[0]
    const heard = generate(`(q==1)+${r * 10}*(q==2)`, [], opts).phases[0]
    expect(quiet[2]).toBeNaN()
    expect(quiet[3]).toBeNaN()
    expect(heard[2]).not.toBeNaN()
    expect(generate('0', [], opts).phases[0].every(Number.isNaN)).toBe(true)
  })
})
