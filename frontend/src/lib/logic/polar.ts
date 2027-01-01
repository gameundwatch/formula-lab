/**
 * Maps one cycle of a waveform onto a circle for the Polar Waveform viewer.
 *
 * Phase becomes the angle: sample 0 sits at 12 o'clock and the cycle runs clockwise
 * (on a canvas, whose y axis points down). Amplitude becomes the radius: 0 lies on
 * the zero circle, +1 on the outer radius and -1 at the centre. A sample below -1
 * stays at the centre rather than flipping to the far side.
 */

/** The share of the outer radius that the zero circle takes. */
export const POLAR_ZERO_RATIO = 0.5

/** The radius of the zero circle for a given outer radius. */
export function polarZeroRadius(outer: number): number {
  return outer * POLAR_ZERO_RATIO
}

/** The radius that an amplitude maps to, never below 0. */
export function polarRadius(v: number, outer: number): number {
  const zero = polarZeroRadius(outer)
  return Math.max(0, zero + v * (outer - zero))
}

/** The angle, in radians from the +x axis, of phase `t` (cycles, 0 = 12 o'clock). */
export function polarAngle(t: number): number {
  return 2 * Math.PI * t - Math.PI / 2
}

/**
 * The polyline of one cycle: `points` + 1 (x, y) pairs around (cx, cy), the last
 * equal to the first so the path closes. Each point takes the sample at its phase.
 */
export function polarPath(
  buf: ArrayLike<number>,
  points: number,
  cx: number,
  cy: number,
  outer: number,
): Float32Array {
  const out = new Float32Array((points + 1) * 2)
  const len = buf.length
  for (let i = 0; i <= points; i++) {
    const t = (i % points) / points
    const r = polarRadius(buf[Math.floor(t * len)], outer)
    const a = polarAngle(t)
    out[i * 2] = cx + r * Math.cos(a)
    out[i * 2 + 1] = cy + r * Math.sin(a)
  }
  return out
}
