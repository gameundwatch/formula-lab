import { describe, expect, it } from 'vitest'
import type { Frame } from '$lib/types'
import { N } from './dsp/generate'
import { buildPngPixels, buildWavBytes } from './serum-export'

function frame(fill: (n: number) => number): Frame {
  const f = new Float32Array(N)
  for (let n = 0; n < N; n++) f[n] = fill(n)
  return f
}

describe('buildWavBytes', () => {
  const table: Frame[] = [frame((n) => (n === 0 ? 1 : n === 1 ? -1 : 0)), frame(() => 0)]
  const buf = buildWavBytes(table)
  const v = new DataView(buf)
  const tag = (o: number) =>
    String.fromCharCode(v.getUint8(o), v.getUint8(o + 1), v.getUint8(o + 2), v.getUint8(o + 3))

  it('has RIFF/WAVE/fmt/clm/data chunks', () => {
    expect(tag(0)).toBe('RIFF')
    expect(tag(8)).toBe('WAVE')
    expect(tag(12)).toBe('fmt ')
    expect(tag(36)).toBe('clm ')
  })

  it('total length matches the RIFF header', () => {
    expect(buf.byteLength).toBe(8 + v.getUint32(4, true))
    // 2 frames * N samples * 2 bytes of PCM data
    expect(table.length * N * 2).toBe(2 * N * 2)
  })

  it('encodes +1 -> 0x7FFF and -1 -> 0x8000 (16-bit)', () => {
    // locate 'data' chunk, then read the first two samples
    let o = 36
    // skip clm chunk: 'clm ' + u32 len + padded body
    const clmLen = v.getUint32(40, true)
    o = 44 + clmLen + (clmLen % 2)
    expect(tag(o)).toBe('data')
    const dataStart = o + 8
    expect(v.getInt16(dataStart, true)).toBe(0x7fff) // +1
    expect(v.getUint16(dataStart + 2, true)).toBe(0x8000) // -1
  })
})

describe('buildPngPixels', () => {
  it('produces a 2048x256 opaque grayscale buffer', () => {
    const px = buildPngPixels([frame(() => 0.5)])
    expect(px.width).toBe(2048)
    expect(px.height).toBe(256)
    expect(px.data.length).toBe(2048 * 256 * 4)
    expect(px.data[3]).toBe(255) // alpha
    expect(px.data[0]).toBe(px.data[1]) // grayscale: r==g==b
    expect(px.data[1]).toBe(px.data[2])
  })
})
