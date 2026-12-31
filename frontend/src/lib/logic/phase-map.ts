/**
 * The pure part of the Spectral Phase Map: harmonics across, frames down, each cell
 * coloured by the harmonic's phase in that frame. A phase in cycles maps to a hue on a
 * closed wheel, so -0.5 and +0.5 (the same phase) get the same colour and a jump between
 * frames shows as an edge of colour.
 */

/** The hue in degrees [0, 360) for a phase in cycles; -0.5 maps to 0, 0 to 180. */
export function phaseHue(phase: number): number {
  const h = ((phase + 0.5) * 360) % 360
  return h < 0 ? h + 360 : h
}

/** HSL (hue in degrees, saturation and lightness in 0..1) to sRGB channels 0..255. */
export function hslToRgb(hue: number, sat: number, light: number): [number, number, number] {
  const k = (n: number) => (n + hue / 30) % 12
  const a = sat * Math.min(light, 1 - light)
  const f = (n: number) => light - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1))
  return [Math.round(f(0) * 255), Math.round(f(8) * 255), Math.round(f(4) * 255)]
}

/**
 * RGBA pixels of the map, `bins` wide and one row per frame (frame 0 at the top). Column
 * q - 1 holds harmonic q. A harmonic with no phase (NaN, or past the end of the frame's
 * array) is left transparent, so the well colour shows through.
 */
export function phaseMapPixels(
  phases: readonly Float32Array[],
  bins: number,
  sat: number,
  light: number,
): Uint8ClampedArray<ArrayBuffer> {
  const px = new Uint8ClampedArray(bins * phases.length * 4)
  phases.forEach((frame, f) => {
    for (let q = 1; q <= bins; q++) {
      const p = q < frame.length ? frame[q] : Number.NaN
      if (Number.isNaN(p)) continue
      const [r, g, b] = hslToRgb(phaseHue(p), sat, light)
      const i = (f * bins + q - 1) * 4
      px[i] = r
      px[i + 1] = g
      px[i + 2] = b
      px[i + 3] = 255
    }
  })
  return px
}

/**
 * The y of the current-frame line: the middle of the frame's row when `frames` rows share
 * `height`. A position out of range is clamped to the first or last frame.
 */
export function frameRowCenter(frame: number, frames: number, height: number): number {
  if (frames <= 0) return 0
  const f = Math.max(0, Math.min(frames - 1, Math.floor(frame)))
  return ((f + 0.5) * height) / frames
}
