// Logic: Serum-interop export byte builders (pure). Encoding and download live
// in data/png.ts and data/file-io.ts; here we only build bytes/pixels.
import type { Frame } from '$lib/types'
import { N } from './dsp/generate'

/** Build a .wav (16-bit PCM) with Serum's `clm` chunk (frame length 2048). */
export function buildWavBytes(table: Frame[]): ArrayBuffer {
  const F = table.length
  const total = F * N
  const sr = 44100
  const clmText = '<!>2048 01000000 wavetable (FormulaLab)'
  const clmLen = clmText.length + (clmText.length % 2) // pad even
  const dataLen = total * 2
  const riffLen = 4 + 8 + 16 + 8 + clmLen + 8 + dataLen
  const buf = new ArrayBuffer(8 + riffLen)
  const v = new DataView(buf)
  let o = 0
  const ws = (s: string) => {
    for (const ch of s) v.setUint8(o++, ch.charCodeAt(0))
  }
  const u32 = (n: number) => {
    v.setUint32(o, n, true)
    o += 4
  }
  const u16 = (n: number) => {
    v.setUint16(o, n, true)
    o += 2
  }
  ws('RIFF')
  u32(riffLen)
  ws('WAVE')
  ws('fmt ')
  u32(16)
  u16(1)
  u16(1)
  u32(sr)
  u32(sr * 2)
  u16(2)
  u16(16)
  ws('clm ')
  u32(clmLen)
  ws(clmText)
  if (clmText.length % 2) v.setUint8(o++, 0)
  ws('data')
  u32(dataLen)
  for (let f = 0; f < F; f++) {
    for (let n = 0; n < N; n++) {
      const s = Math.max(-1, Math.min(1, table[f][n]))
      u16(s < 0 ? (s * 0x8000 + 0x10000) & 0xffff : s * 0x7fff)
    }
  }
  return buf
}

export interface PngPixels {
  width: number
  height: number
  data: Uint8ClampedArray
}

/**
 * Build the RGBA pixel buffer for Serum Image Import: 2048x256, luminance =
 * amplitude, top row = frame 0 (Serum reads frames bottom-to-top, so rows are
 * flipped). Dithered 8-bit to reduce banding (non-deterministic, matches origin).
 */
export function buildPngPixels(table: Frame[]): PngPixels {
  const width = 2048
  const height = 256
  const F = table.length
  const data = new Uint8ClampedArray(width * height * 4)
  for (let row = 0; row < height; row++) {
    const rrow = height - 1 - row
    const pos = F > 1 ? (rrow / (height - 1)) * (F - 1) : 0
    const f0 = Math.floor(pos)
    const f1 = Math.min(F - 1, f0 + 1)
    const ft = pos - f0
    for (let n = 0; n < width; n++) {
      const val = table[f0][n] * (1 - ft) + table[f1][n] * ft
      const lum = Math.max(
        0,
        Math.min(255, Math.round(((val + 1) / 2) * 255 + (Math.random() - 0.5) * 0.9)),
      )
      const o = (row * width + n) * 4
      data[o] = lum
      data[o + 1] = lum
      data[o + 2] = lum
      data[o + 3] = 255
    }
  }
  return { width, height, data }
}
