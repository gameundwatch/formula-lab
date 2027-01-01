import { BINS } from './constants'

/**
 * The curve from a relative magnitude to a drawn level. The same as the bar height of
 * Spectral Amp, so a harmonic reads the same in both viewers.
 */
export const AMP_MAP_CURVE = 0.7

/**
 * The levels Spectral Amp Map draws: per frame, harmonics 1..showBins (index q - 1),
 * each in [0, 1]. Every frame is scaled by the one largest magnitude over all frames
 * and the shown harmonics, so a harmonic fading in or out across Position stays
 * comparable from frame to frame. A table with no sound gives all zeros.
 */
export function ampMapLevels(spectra: readonly Float32Array[], showBins: number): Float32Array[] {
  const show = Math.max(0, Math.min(BINS, Math.floor(showBins)))
  let peak = 0
  for (const mag of spectra) {
    for (let q = 1; q <= show; q++) {
      const v = Math.abs(mag[q] ?? 0)
      if (v > peak) peak = v
    }
  }
  return spectra.map((mag) => {
    const levels = new Float32Array(show)
    if (peak < 1e-9) return levels
    for (let q = 1; q <= show; q++) {
      const v = Math.abs(mag[q] ?? 0)
      levels[q - 1] = Number.isFinite(v) ? Math.min(1, v / peak) ** AMP_MAP_CURVE : 0
    }
    return levels
  })
}
