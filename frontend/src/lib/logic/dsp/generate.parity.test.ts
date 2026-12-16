import { describe, expect, it } from 'vitest'
import type { Stage } from '$lib/types'
import { generate } from './generate'

// Values sampled from the origin DSP core (.h2p/source/refactored/formula_lab.html), then
// updated on purpose where Formula Lab was aligned with Serum 2 (v0.9.0 in docs/gapple/features.yaml).
const DEF =
  '(q==1)+(q==2)*.7+((q%5==0)*(5/q)^.4+(q%6==0)*(6/q)^.4)*1.3*(.4+.6*(.5+.5*sin(2*pi*y+q*3))^2)'

function probe(src: string, chain: Stage[], seed: number, frameCount: number) {
  const wt = generate(src, chain, { seed, frameCount })
  const t = wt.table
  const pick = [
    t[0][0],
    t[0][100],
    t[0][1000],
    t[0][2047],
    t[frameCount >> 1][500],
    t[frameCount - 1][777],
  ]
  const sp = wt.spectra[0]
  const spick = [sp[1], sp[2], sp[3], sp[7]]
  const r7 = (v: number) => +v.toFixed(7)
  return {
    isSpectral: wt.isSpectral,
    frames: t.length,
    len: t[0].length,
    pick: pick.map(r7),
    spick: spick.map(r7),
  }
}

describe('generate — parity with origin', () => {
  // v0.9.0 §1: y and z swapped, and Spectrum divides by F (Serum's 256), so a base that
  // uses y moves. §5: q runs to 1024, so the q%5 / q%6 terms gain harmonics 513..1024.
  it('A: default spectral base, 64 frames', () => {
    expect(probe(DEF, [], 0xc0ffee, 64)).toEqual({
      isSpectral: true,
      frames: 64,
      len: 2048,
      pick: [0, 0.0357042, -0.026569, -0.9996418, 0.0585371, -0.0283404],
      spick: [0.0291778, 0.0204245, 0, 0],
    })
  })

  it('B: time-domain base (no q), 16 frames', () => {
    expect(probe('sin(2*pi*x)', [], 0xc0ffee, 16)).toEqual({
      isSpectral: false,
      frames: 16,
      len: 2048,
      pick: [0, 0.5758082, -0.1467305, -0.0061359, 0.0735646, -0.9984756],
      spick: [0, 1, 0, 0],
    })
  })

  // v0.9.0 §5: the phase stage also turns harmonics 513..1024. §6: a Phase stage now sets
  // the phase (as Serum 2) instead of adding to it, so the shape moves.
  it('C: base + filter + phaser chain, 8 frames', () => {
    const chain: Stage[] = [
      { type: 'wave', src: 'sin(in*pi)', isMuted: false },
      { type: 'phase', src: '.005*p^2', isMuted: false },
    ]
    expect(probe('(q==1)+(q==2)*.5', chain, 0xc0ffee, 8)).toEqual({
      isSpectral: true,
      frames: 8,
      len: 2048,
      pick: [0.497853, 0.6120997, 0.0233519, 0.4911392, 0.1152602, -0.3199896],
      spick: [0.071166, 0.2754264, 0.0960566, 0.0898709],
    })
  })
})
