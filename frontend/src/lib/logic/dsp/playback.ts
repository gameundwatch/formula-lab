// Pure preview rendering: one audio block of the wavetable, read at a given
// WT position. Kept out of the AudioWorklet processor so it can be unit-tested
// against the original ScriptProcessorNode loop (playback.test.ts).

import type { Frame } from '$lib/types'
import { N } from './constants'

/**
 * Fill `out` with one block. Bilinear: crossfade between the two frames around
 * `pos`, and between the two samples around the running phase.
 *
 * @returns the phase to carry into the next block.
 */
export function renderBlock(
  out: Float32Array,
  table: Frame[],
  pos: number,
  freqHz: number,
  sampleRateHz: number,
  phase: number,
): number {
  const frameCount = table.length
  if (!frameCount) {
    out.fill(0)
    return phase
  }

  const f0 = Math.min(frameCount - 1, Math.floor(pos))
  const f1 = Math.min(frameCount - 1, f0 + 1)
  const ft = pos - f0
  const frame0 = table[f0]
  const frame1 = table[f1]
  const step = freqHz / sampleRateHz

  for (let i = 0; i < out.length; i++) {
    phase += step
    phase -= Math.floor(phase)
    const sp = phase * N
    const s0 = Math.floor(sp) % N
    const s1 = (s0 + 1) % N
    const st = sp - s0
    const a = frame0[s0] * (1 - st) + frame0[s1] * st
    const b = frame1[s0] * (1 - st) + frame1[s1] * st
    out[i] = a * (1 - ft) + b * ft
  }
  return phase
}
