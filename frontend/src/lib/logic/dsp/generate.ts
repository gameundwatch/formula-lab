import { getFormulaSpace, VF } from '$lib/logic/formula/language'
import { compile } from '$lib/logic/formula/parser'
import type {
  CompiledFn,
  FormulaSpace,
  OutMode,
  OutputMode,
  SignalOutputs,
  Stage,
  Wavetable,
} from '$lib/types'
import { BINS, N } from './constants'
import { fft } from './fft'
import { makeR } from './rand'

export { BINS, N }

/**
 * A harmonic whose magnitude is below this fraction of its frame's largest magnitude has no
 * shown phase (NaN in `Wavetable.phases`): its phase is FFT round-off, not signal. 1e-3 = -60 dB.
 */
export const PHASE_MIN_REL_MAGNITUDE = 1e-3

export interface GenerateOptions {
  seed: number
  frameCount: number
  /** The Base's and the final Out's output modes; absent ones take the defaults. */
  output?: SignalOutputs
}

/** v0.9.0 §6: a Wave formula is normalised, Spectrum and Phase are taken as they are. */
export function defaultOutput(space: FormulaSpace): OutputMode {
  return space === 'wave' ? 'normalize' : 'raw'
}
/** The final Out keeps the old behaviour: the whole table scaled to a peak of 1. */
export const DEFAULT_OUT: OutMode = 'normalize'

/**
 * Applies a mode to one formula's values over all frames, in place. Clamp uses the range
 * Serum 2 clamps that space to: -1..1 for a waveform, 0..1 for magnitudes and phases.
 */
function applyMode(values: Float32Array[], mode: OutputMode, lo: number, hi: number): void {
  if (mode === 'clamp') {
    for (const a of values)
      for (let i = 0; i < a.length; i++) a[i] = Math.min(hi, Math.max(lo, a[i]))
  } else if (mode === 'normalize') {
    let peak = 0
    for (const a of values) for (let i = 0; i < a.length; i++) peak = Math.max(peak, Math.abs(a[i]))
    if (peak > 1e-9) for (const a of values) for (let i = 0; i < a.length; i++) a[i] /= peak
  }
}

interface StageCompiled {
  type: FormulaSpace
  fn: CompiledFn
  si: number
  output: OutputMode
}

const SPACE_LABEL: Record<FormulaSpace, string> = {
  wave: 'Wave',
  spectrum: 'Spectrum',
  phase: 'Phase',
}

/**
 * The frame variables, as Serum 2 fills them (v0.9.0 §1): z runs 0..1 and y runs -1..1
 * across the frames. Serum builds 256 frames and divides by 255 in Wave and Phase mode and
 * by 256 in Spectrum mode; here 256 is the table's frame count F, so F = 256 matches Serum.
 */
export function frameVars(space: FormulaSpace, f: number, F: number): { y: number; z: number } {
  if (space === 'spectrum') return { z: f / F, y: (2 * f) / F - 1 }
  const z = F > 1 ? f / (F - 1) : 0
  return { z, y: 2 * z - 1 }
}

export function generate(src: string, chain: Stage[], opts: GenerateOptions): Wavetable {
  const { seed, frameCount } = opts
  let fn: CompiledFn
  const baseSpace = getFormulaSpace(src) ?? 'wave'
  const spectral = baseSpace === 'spectrum'
  try {
    ;({ fn } = compile(src, { space: baseSpace, isBase: true }))
  } catch (e) {
    throw new Error('Base: ' + (e as Error).message)
  }
  const stages: StageCompiled[] = []
  ;(chain || []).forEach((s, ci) => {
    if (s.isMuted || !s.src || !s.src.trim()) return
    try {
      const c = compile(s.src, { space: s.type })
      stages.push({
        type: s.type,
        fn: c.fn,
        si: stages.length,
        output: s.output ?? defaultOutput(s.type),
      })
    } catch (e) {
      const label = SPACE_LABEL[s.type]
      throw new Error('Stage ' + (ci + 1) + ' (' + label + '): ' + (e as Error).message)
    }
  })
  const F = frameCount
  const R = makeR(seed)
  // Each formula runs over every frame before the next one, so a mode can see all frames.

  // ---- base ----
  let bufs: Float32Array[] = []
  const baseMode = opts.output?.base ?? defaultOutput(baseSpace)
  if (spectral) {
    const mags: Float32Array[] = []
    for (let f = 0; f < F; f++) {
      const { y, z } = frameVars(baseSpace, f, F)
      R.frame = f
      const mag = new Float32Array(BINS + 1)
      for (let q = 1; q <= BINS; q++) {
        R.idx = q
        const v = fn(0, 0, y, z, q, R, VF, 0)
        mag[q] = Number.isFinite(v) ? v : 0
      }
      mags.push(mag)
    }
    applyMode(mags, baseMode, 0, 1)
    for (const mag of mags) {
      const re = new Float32Array(N)
      const im = new Float32Array(N)
      for (let q = 1; q <= BINS; q++) {
        if (N - q === q) continue // a sine has nothing at the half rate
        const m = (mag[q] * N) / 2
        im[q] = -m // phase 0 = sine basis
        im[N - q] = m
      }
      fft(re, im, true)
      bufs.push(re)
    }
  } else {
    for (let f = 0; f < F; f++) {
      const { y, z } = frameVars(baseSpace, f, F)
      R.frame = f
      const buf = new Float32Array(N)
      for (let n = 0; n < N; n++) {
        const w = n / N
        const x = -1 + 2 * w
        R.idx = n
        const v = fn(x, w, y, z, 0, R, VF, 0)
        buf[n] = Number.isFinite(v) ? v : 0
      }
      bufs.push(buf)
    }
    applyMode(bufs, baseMode, -1, 1)
  }

  // ---- chain stages, in order ----
  for (const st of stages) {
    const RS = {
      rand: (s: number) => R.rand(s + 512 * (st.si + 1)),
      rrnd: (s: number) => R.rrnd(s + 512 * (st.si + 1)),
    }
    if (st.type === 'wave') {
      const outs: Float32Array[] = []
      for (let f = 0; f < F; f++) {
        const { y, z } = frameVars('wave', f, F)
        R.frame = f
        const out = new Float32Array(N)
        for (let n = 0; n < N; n++) {
          const w = n / N
          const x = -1 + 2 * w
          R.idx = n
          const v = st.fn(x, w, y, z, 0, RS, VF, bufs[f][n])
          out[n] = Number.isFinite(v) ? v : 0
        }
        outs.push(out)
      }
      applyMode(outs, st.output, -1, 1)
      bufs = outs
      continue
    }
    // Spectrum and Phase read the frame's spectrum.
    const spectra = bufs.map((buf) => {
      const re = Float32Array.from(buf)
      const im = new Float32Array(N)
      fft(re, im, false)
      return { re, im }
    })
    const values: Float32Array[] = []
    for (let f = 0; f < F; f++) {
      const { y, z } = frameVars(st.type, f, F)
      R.frame = f
      const { re, im } = spectra[f]
      const vals = new Float32Array(BINS + 1)
      for (let q = 1; q <= BINS; q++) {
        R.idx = q
        const M = Math.hypot(re[q], im[q])
        let inVal: number
        if (st.type === 'spectrum') {
          inVal = (2 * M) / N // display-scale magnitude
        } else {
          // `in` = the harmonic's phase in cycles [0,1), sine basis
          inVal = 0
          if (M > 1e-12) {
            inVal = (Math.atan2(im[q], re[q]) + Math.PI / 2) / (2 * Math.PI)
            inVal -= Math.floor(inVal)
          }
        }
        const v = st.fn(0, 0, y, z, q, RS, VF, inVal)
        vals[q] = Number.isFinite(v) ? v : 0
      }
      values.push(vals)
    }
    applyMode(values, st.output, 0, 1)
    for (let f = 0; f < F; f++) {
      const { re, im } = spectra[f]
      const vals = values[f]
      for (let q = 1; q <= BINS; q++) {
        const half = N - q === q // the half-rate bin is its own mirror
        if (st.type === 'spectrum') {
          // the output replaces the magnitude, the phase is kept, a negative value flips it
          const M = Math.hypot(re[q], im[q])
          if (M > 1e-12) {
            const k = (vals[q] * N) / 2 / M
            re[q] *= k
            im[q] *= k
            if (!half) {
              re[N - q] *= k
              im[N - q] *= k
            }
          } else if (!half) {
            const m = (vals[q] * N) / 2 // born from zero: sine basis
            re[q] = 0
            im[q] = -m
            re[N - q] = 0
            im[N - q] = m
          }
        } else {
          // the output is the harmonic's new phase in cycles, sine basis (as Serum 2)
          const M = Math.hypot(re[q], im[q])
          const th = 2 * Math.PI * vals[q] - Math.PI / 2
          re[q] = M * Math.cos(th)
          im[q] = M * Math.sin(th)
          if (!half) {
            re[N - q] = re[q]
            im[N - q] = -im[q] // conjugate symmetry (real output)
          } else {
            im[q] = 0
          }
        }
      }
      fft(re, im, true)
      bufs[f] = re
    }
  }

  // ---- out ----
  applyMode(bufs, opts.output?.out ?? DEFAULT_OUT, -1, 1)

  // ---- display magnitude and phase, from what comes out ----
  const specs: Float32Array[] = []
  const phases: Float32Array[] = []
  for (const buf of bufs) {
    const re = Float32Array.from(buf)
    const im = new Float32Array(N)
    fft(re, im, false)
    const mag = new Float32Array(BINS + 1)
    let peak = 0
    for (let q = 1; q <= BINS; q++) {
      mag[q] = (2 * Math.hypot(re[q], im[q])) / N
      if (mag[q] > peak) peak = mag[q]
    }
    // Phase in cycles, sine basis (as the Phase stage), wrapped to [-0.5, 0.5).
    const ph = new Float32Array(BINS + 1).fill(Number.NaN)
    const floor = peak * PHASE_MIN_REL_MAGNITUDE
    if (peak > 1e-9) {
      for (let q = 1; q <= BINS; q++) {
        if (mag[q] < floor) continue
        const p = (Math.atan2(im[q], re[q]) + Math.PI / 2) / (2 * Math.PI)
        const w = Math.fround(p - Math.floor(p + 0.5))
        ph[q] = w >= 0.5 ? w - 1 : w // float32 rounding can land on +0.5
      }
    }
    specs.push(mag)
    phases.push(ph)
  }
  return {
    table: bufs,
    spectra: specs,
    phases,
    isSpectral: spectral,
  }
}
