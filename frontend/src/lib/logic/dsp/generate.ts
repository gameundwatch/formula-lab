// Wavetable synthesis: base formula -> chain of filter/phaser stages -> out.
// PURE: seed and frameCount come in as params, a result object comes out.
// Framework-agnostic; Worker-ready (see issues.md ISSUE-001).

import { getFormulaSpace, VF } from '$lib/logic/formula/language'
import { compile } from '$lib/logic/formula/parser'
import type { CompiledFn, FormulaSpace, Stage, Wavetable } from '$lib/types'
import { BINS, N } from './constants'
import { fft } from './fft'
import { makeR } from './rand'

export { BINS, N }

export interface GenerateOptions {
  seed: number
  frameCount: number
}

interface StageCompiled {
  type: FormulaSpace
  fn: CompiledFn
  si: number
}

const SPACE_LABEL: Record<FormulaSpace, string> = {
  wave: 'Wave',
  spectrum: 'Spectrum',
  phase: 'Phase',
}

export function generate(src: string, chain: Stage[], opts: GenerateOptions): Wavetable {
  const { seed, frameCount } = opts
  let fn: CompiledFn
  // Base has no recorded space: its text is the only source. A Base that names
  // none (a bare constant) is time-domain, as it has always been.
  const baseSpace = getFormulaSpace(src) ?? 'wave'
  const spectral = baseSpace === 'spectrum'
  try {
    ;({ fn } = compile(src, { space: baseSpace, isBase: true }))
  } catch (e) {
    throw new Error('Base: ' + (e as Error).message)
  }
  // compile active stages up-front; report errors with the stage's 1-based
  // position in the chain UI (counting muted/empty rows too).
  const stages: StageCompiled[] = []
  ;(chain || []).forEach((s, ci) => {
    if (s.isMuted || !s.src || !s.src.trim()) return
    try {
      const c = compile(s.src, { space: s.type })
      stages.push({ type: s.type, fn: c.fn, si: stages.length })
    } catch (e) {
      const label = SPACE_LABEL[s.type]
      throw new Error('Stage ' + (ci + 1) + ' (' + label + '): ' + (e as Error).message)
    }
  })
  const hasPhase = stages.some((s) => s.type === 'phase')
  const F = frameCount
  const R = makeR(seed)
  const frames: Float32Array[] = []
  const specs: Float32Array[] = []
  const phs: (Float32Array | null)[] = []
  for (let f = 0; f < F; f++) {
    const y = F > 1 ? f / (F - 1) : 0
    const z = y * 2 - 1
    R.frame = f
    let buf = new Float32Array(N)
    const mag = new Float32Array(BINS + 1)
    // ---- base ----
    if (spectral) {
      const re = new Float32Array(N)
      const im = new Float32Array(N)
      for (let q = 1; q <= BINS; q++) {
        R.idx = q
        let v = fn(0, 0, y, z, q, R, VF, 0)
        if (!Number.isFinite(v)) v = 0
        mag[q] = v
        const m = (v * N) / 2
        re[q] = 0
        im[q] = -m // phase 0 = sine basis
        re[N - q] = 0
        im[N - q] = m
      }
      fft(re, im, true)
      for (let n = 0; n < N; n++) buf[n] = re[n]
    } else {
      for (let n = 0; n < N; n++) {
        const w = n / N
        const x = -1 + 2 * w
        R.idx = n
        let v = fn(x, w, y, z, 0, R, VF, 0)
        if (!Number.isFinite(v)) v = 0
        buf[n] = v
      }
    }
    // ---- chain stages, in order ----
    // cumulative phase (cycles) applied by phaser stages, for the phase display
    const phf = hasPhase ? new Float32Array(BINS + 1) : null
    stages.forEach((st) => {
      // each stage gets decorrelated rand sites
      const RS = {
        rand: (s: number) => R.rand(s + 512 * (st.si + 1)),
        rrnd: (s: number) => R.rrnd(s + 512 * (st.si + 1)),
      }
      if (st.type === 'spectrum') {
        // FFT-bin domain: in = existing bin magnitude of the incoming waveform.
        // The formula's output replaces the magnitude; phase is preserved.
        // Negative outputs flip the bin 180°.
        const re = Float32Array.from(buf)
        const im = new Float32Array(N)
        fft(re, im, false)
        for (let q = 1; q <= BINS; q++) {
          R.idx = q
          const M = Math.hypot(re[q], im[q])
          const inVal = (2 * M) / N // display-scale magnitude
          let v = st.fn(0, 0, y, z, q, RS, VF, inVal)
          if (!Number.isFinite(v)) v = 0
          if (M > 1e-12) {
            const k = (v * N) / 2 / M // rescale, keep phase
            re[q] *= k
            im[q] *= k
            re[N - q] *= k
            im[N - q] *= k
          } else {
            const m = (v * N) / 2 // born-from-zero: sine basis
            re[q] = 0
            im[q] = -m
            re[N - q] = 0
            im[N - q] = m
          }
        }
        fft(re, im, true)
        for (let n = 0; n < N; n++) buf[n] = re[n]
      } else if (st.type === 'wave') {
        // time domain: out[n] = f(in=buf[n], x, w, y, z)
        const out = new Float32Array(N)
        for (let n = 0; n < N; n++) {
          const w = n / N
          const x = -1 + 2 * w
          R.idx = n
          let v = st.fn(x, w, y, z, 0, RS, VF, buf[n])
          if (!Number.isFinite(v)) v = 0
          out[n] = v
        }
        buf = out
      } else {
        // 'phase': FFT -> add 2π·φ(p) [cycles] to each harmonic -> inverse FFT.
        // `in` = the harmonic's existing phase in cycles [0,1), sin-basis.
        const re = Float32Array.from(buf)
        const im = new Float32Array(N)
        fft(re, im, false)
        for (let q = 1; q <= BINS; q++) {
          R.idx = q
          const M = Math.hypot(re[q], im[q])
          const thRaw = Math.atan2(im[q], re[q])
          let inCyc = 0
          if (M > 1e-12) {
            inCyc = (thRaw + Math.PI / 2) / (2 * Math.PI) // raw -> sin-basis cycles
            inCyc -= Math.floor(inCyc) // normalise to [0,1)
          }
          let phi = st.fn(0, 0, y, z, q, RS, VF, inCyc)
          if (!Number.isFinite(phi)) phi = 0
          if (phf) phf[q] += phi
          const th = thRaw + 2 * Math.PI * phi
          const nr = M * Math.cos(th)
          const ni = M * Math.sin(th)
          re[q] = nr
          im[q] = ni
          re[N - q] = nr
          im[N - q] = -ni // conjugate symmetry (real output)
        }
        fft(re, im, true)
        for (let n = 0; n < N; n++) buf[n] = re[n]
      }
    })
    // ---- display magnitude ----
    // if any stage transformed the waveform, re-analyse the final buffer;
    // otherwise keep the (exact) base magnitudes for spectral mode.
    if (stages.length || !spectral) {
      const re = Float32Array.from(buf)
      const im = new Float32Array(N)
      fft(re, im, false)
      for (let q = 1; q <= BINS; q++) mag[q] = (2 * Math.hypot(re[q], im[q])) / N
    }
    frames.push(buf)
    specs.push(mag)
    phs.push(phf)
  }
  // global normalize
  let peak = 0
  for (const fr of frames) for (let n = 0; n < N; n++) peak = Math.max(peak, Math.abs(fr[n]))
  if (peak > 1e-9) {
    const g = 1 / peak
    for (const fr of frames) for (let n = 0; n < N; n++) fr[n] *= g
    for (const sp of specs) for (let q = 1; q <= BINS; q++) sp[q] = Math.abs(sp[q]) * g
  }
  return { table: frames, spectra: specs, phases: phs, isSpectral: spectral }
}
