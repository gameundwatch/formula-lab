import type { Frame } from '$lib/types'

/**
 * Per-frame level and shape statistics of a wavetable, one entry per frame in frame
 * order. Amplitudes are in sample units (full scale = 1); crest is in dB.
 */
export interface WaveformStats {
  /** The largest absolute sample. */
  peak: Float64Array
  /** The root mean square of the samples. */
  rms: Float64Array
  /** 20·log10(peak / rms). NaN for a silent frame (rms ≤ SILENT_RMS). */
  crest: Float64Array
  /** The mean of the samples (signed). */
  dc: Float64Array
  /** |first sample − last sample|: the step the cycle makes where it loops. */
  edge: Float64Array
  /**
   * The RMS of the sample-wise difference from the previous frame: how much the shape
   * changes, not how loud it is (a polarity flip keeps RMS and maximises this).
   * NaN for the first frame, which has no previous one.
   */
  delta: Float64Array
}

/** Below this RMS a frame counts as silent and has no crest factor (as the 2D Waveform). */
export const SILENT_RMS = 1e-9

export function waveformStats(table: readonly Frame[]): WaveformStats {
  const F = table.length
  const out: WaveformStats = {
    peak: new Float64Array(F),
    rms: new Float64Array(F),
    crest: new Float64Array(F),
    dc: new Float64Array(F),
    edge: new Float64Array(F),
    delta: new Float64Array(F),
  }
  for (let f = 0; f < F; f++) {
    const buf = table[f]
    const n = buf.length
    if (!n) {
      out.crest[f] = Number.NaN
      out.delta[f] = Number.NaN
      continue
    }
    const prev = f > 0 ? table[f - 1] : undefined
    let pk = 0
    let sq = 0
    let sum = 0
    let dsq = 0
    for (let i = 0; i < n; i++) {
      const v = buf[i]
      const a = Math.abs(v)
      if (a > pk) pk = a
      sq += v * v
      sum += v
      if (prev) {
        const d = v - (prev[i] ?? 0)
        dsq += d * d
      }
    }
    const rms = Math.sqrt(sq / n)
    out.peak[f] = pk
    out.rms[f] = rms
    out.crest[f] = rms > SILENT_RMS ? 20 * Math.log10(pk / rms) : Number.NaN
    out.dc[f] = sum / n
    out.edge[f] = Math.abs(buf[0] - buf[n - 1])
    out.delta[f] = prev ? Math.sqrt(dsq / n) : Number.NaN
  }
  return out
}
