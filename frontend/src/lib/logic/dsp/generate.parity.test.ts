import { describe, expect, it } from 'vitest'
import type { Stage } from '$lib/types'
import { generate } from './generate'

// Parity reference: exact sampled values produced by the ORIGIN implementation
// (.h2p/source/refactored/formula_lab.html DSP core) for the same inputs.
// These values lock DSP fidelity: any change to them is a change to the sound.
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
  it('A: default spectral base, 64 frames', () => {
    expect(probe(DEF, [], 0xc0ffee, 64)).toEqual({
      isSpectral: true,
      frames: 64,
      len: 2048,
      pick: [0, 0.051749, -0.0400207, -0.8913643, 0.1071257, -0.0724321],
      spick: [0.0441969, 0.0309378, 0, 0],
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

  it('C: base + filter + phaser chain, 8 frames', () => {
    const chain: Stage[] = [
      // relabelled in v0.4.0 (filter/phaser -> wave/phase); same branches, so
      // the expected values below must not move. See ADR-0004.
      { type: 'wave', src: 'sin(in*pi)', isMuted: false },
      { type: 'phase', src: '.005*p^2', isMuted: false },
    ]
    expect(probe('(q==1)+(q==2)*.5', chain, 0xc0ffee, 8)).toEqual({
      isSpectral: true,
      frames: 8,
      len: 2048,
      pick: [0.7249981, 0.407409, 0.0595953, 0.7193189, 0.2433094, 0.3751275],
      spick: [0.1203211, 0.4656661, 0.1624038, 0.1519456],
    })
  })
})
