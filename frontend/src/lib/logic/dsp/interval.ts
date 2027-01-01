// The interval from the fundamental to a harmonic, named against equal temperament.
// Harmonics are not folded into twelve pitch classes for display: each keeps its own
// bar, and only the label drops the octaves (harmonic 3 is a P5, not a P12).

/** Equal-tempered interval names by semitone within the octave. */
export const INTERVAL_NAMES = [
  'P1',
  'm2',
  'M2',
  'm3',
  'M3',
  'P4',
  'TT',
  'P5',
  'm6',
  'M6',
  'm7',
  'M7',
] as const

/**
 * Deviations smaller than this, in cents, carry no sign. Harmonics 3 (+2 cents) and
 * 9 (+4 cents) read as their equal-tempered intervals; harmonic 5 (-14 cents) does not.
 */
export const CENTS_MARK = 10

export interface HarmonicInterval {
  /** The equal-tempered interval nearest to the harmonic, octaves dropped. */
  name: string
  /** Whole octaves above the fundamental of that nearest interval. */
  octaves: number
  /** The harmonic's distance from that interval, in cents, rounded (-50..50). */
  cents: number
  /** `name` plus a sign for the direction of `cents`, e.g. `m7−`, `P5`, `8va`. */
  label: string
}

/**
 * Names harmonic `q` (1 = the fundamental) by its interval above the fundamental.
 * The fundamental is `R`; any other octave of it is `8va`. A harmonic more than
 * CENTS_MARK cents off the nearest equal-tempered interval gets `+` (sharp) or `−` (flat).
 */
export function intervalOf(q: number): HarmonicInterval {
  const semis = 12 * Math.log2(q)
  const nearest = Math.round(semis)
  const cents = Math.round((semis - nearest) * 100) || 0 // no -0
  const octaves = Math.floor(nearest / 12)
  const step = nearest - octaves * 12
  const name = step !== 0 ? INTERVAL_NAMES[step] : octaves === 0 ? 'R' : '8va'
  const sign = cents >= CENTS_MARK ? '+' : cents <= -CENTS_MARK ? '−' : ''
  return { name, octaves, cents, label: name + sign }
}
