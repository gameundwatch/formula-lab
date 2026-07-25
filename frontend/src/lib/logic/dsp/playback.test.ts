// Parity: renderBlock must produce bit-identical output to the original
// ScriptProcessorNode loop (player.ts before the AudioWorklet migration,
// commit 72a14e7). The reference below is that loop transcribed verbatim, with
// the per-sample getPos()/getFreqHz() calls replaced by the constants they
// returned within a block.

import { describe, expect, it } from 'vitest'
import type { Frame } from '$lib/types'
import { N } from './generate'
import { renderBlock } from './playback'

/** The original onaudioprocess body, verbatim. */
function reference(
  out: Float32Array,
  table: Frame[],
  pos: number,
  freq: number,
  sampleRate: number,
  phase: number,
): number {
  const F = table.length
  for (let i = 0; i < out.length; i++) {
    if (!F) {
      out[i] = 0
      continue
    }
    const posf = pos
    const f0 = Math.min(F - 1, Math.floor(posf))
    const f1 = Math.min(F - 1, f0 + 1)
    const ft = posf - f0
    phase += freq / sampleRate
    phase -= Math.floor(phase)
    const sp = phase * N
    const s0 = Math.floor(sp) % N
    const s1 = (s0 + 1) % N
    const st = sp - s0
    const a = table[f0][s0] * (1 - st) + table[f0][s1] * st
    const b = table[f1][s0] * (1 - st) + table[f1][s1] * st
    out[i] = a * (1 - ft) + b * ft
  }
  return phase
}

/** Deterministic pseudo-random table (no dependency on rand.ts's stream). */
function buildTable(frameCount: number): Frame[] {
  let seed = 0x1234_5678
  const next = () => {
    seed = (seed * 1_664_525 + 1_013_904_223) >>> 0
    return seed / 0x1_0000_0000
  }
  return Array.from({ length: frameCount }, () => {
    const f = new Float32Array(N)
    for (let i = 0; i < N; i++) f[i] = next() * 2 - 1
    return f
  })
}

describe('renderBlock', () => {
  const cases: Array<[label: string, frameCount: number, pos: number, freqHz: number]> = [
    ['single frame', 1, 0, 65.41],
    ['integer position', 64, 12, 65.41],
    ['fractional position (frame crossfade)', 64, 12.37, 130.81],
    ['last frame (f1 clamps to f0)', 64, 63, 261.63],
    ['max table, high pitch', 256, 128.5, 261.63],
    ['sub-sample step (phase never wraps in one block)', 16, 3.5, 1],
  ]

  for (const [label, frameCount, pos, freqHz] of cases) {
    it(`matches the original loop — ${label}`, () => {
      const table = buildTable(frameCount)
      const sampleRateHz = 44_100
      // several consecutive blocks, so a drifting phase would show up
      let phaseA = 0
      let phaseB = 0
      for (let block = 0; block < 8; block++) {
        const actual = new Float32Array(128)
        const expected = new Float32Array(128)
        phaseA = renderBlock(actual, table, pos, freqHz, sampleRateHz, phaseA)
        phaseB = reference(expected, table, pos, freqHz, sampleRateHz, phaseB)
        expect(Array.from(actual)).toEqual(Array.from(expected))
        expect(phaseA).toBe(phaseB)
      }
    })
  }

  it('outputs silence for an empty table', () => {
    const out = new Float32Array(128).fill(0.5)
    const phase = renderBlock(out, [], 0, 440, 44_100, 0.25)
    expect(Array.from(out)).toEqual(Array.from(new Float32Array(128)))
    expect(phase).toBe(0.25)
  })
})
