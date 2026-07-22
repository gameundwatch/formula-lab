// Chroma colouring for the spectrum/phase views (pitch-class of a harmonic).
export const NOTE_NAMES = ['R', '♭2', '2', '♭3', '3', '4', '♯4', '5', '♭6', '6', '♭7', '7']
// just-intonation semitone positions (Pitchmap-faithful): 5/4 long3rd, 6/5 short3rd, 3/2 fifth, 7/4 b7
export const PC_TARGETS = [
  0, 1.117, 2.039, 3.156, 3.863, 4.98, 5.833, 7.02, 8.137, 8.843, 10.175, 11.117,
]
export const CHORD_ENABLED = new Set([0, 4, 7]) // default: R / M3 / P5

export function chromaOf(q: number): number {
  const st = 12 * Math.log2(q)
  return ((st % 12) + 12) % 12
}

export function hueOf(pc: number): number {
  return (pc / 12) * 360
}

export function isChordTone(pc: number): boolean {
  for (const i of CHORD_ENABLED) {
    const t = PC_TARGETS[i]
    if (Math.abs(pc - t) < 0.25 || Math.abs(pc - t - 12) < 0.25) return true
  }
  return false
}
