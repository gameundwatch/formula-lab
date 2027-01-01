/**
 * The three numbers the Spectral Contour viewer draws per frame, from the frame's
 * harmonic magnitudes (`Wavetable.spectra`: index q = 1..BINS, index 0 unused).
 */
export interface ContourPoint {
  /** Magnitude-weighted mean harmonic number. NaN for a silent frame. */
  centroid: number
  /** Magnitude-weighted standard deviation around the centroid, in harmonics. NaN for a silent frame. */
  spread: number
  /**
   * Energy (magnitude squared) in the odd harmonics 1, 3, 5, ... over the energy in the
   * even ones 2, 4, 6, .... Infinity when there is no even energy; NaN for a silent frame.
   */
  oddEven: number
}

/** Below this total magnitude a frame counts as silent. */
const SILENT = 1e-9

export function contourOf(mag: Float32Array): ContourPoint {
  let sum = 0
  let moment = 0
  let odd = 0
  let even = 0
  for (let q = 1; q < mag.length; q++) {
    const m = Math.abs(mag[q])
    sum += m
    moment += q * m
    if (q % 2) odd += m * m
    else even += m * m
  }
  if (sum < SILENT) return { centroid: Number.NaN, spread: Number.NaN, oddEven: Number.NaN }
  const centroid = moment / sum
  let dev = 0
  for (let q = 1; q < mag.length; q++) dev += (q - centroid) ** 2 * Math.abs(mag[q])
  return {
    centroid,
    spread: Math.sqrt(dev / sum),
    oddEven: even > 0 ? odd / even : Number.POSITIVE_INFINITY,
  }
}

/** One point per frame, in frame order. */
export function contourOfTable(spectra: readonly Float32Array[]): ContourPoint[] {
  return spectra.map(contourOf)
}

/**
 * Maps an odd/even ratio onto [0, 1] as the odd share of the energy, r / (1 + r):
 * 0 = even harmonics only, 0.5 = balanced, 1 = odd harmonics only. Keeps Infinity
 * on the chart. NaN stays NaN.
 */
export function oddShare(ratio: number): number {
  if (ratio === Number.POSITIVE_INFINITY) return 1
  return ratio / (1 + ratio)
}
