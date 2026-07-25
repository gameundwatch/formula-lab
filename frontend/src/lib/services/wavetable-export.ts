// Service: Serum-targeted wavetable output. Composes logic/serum-export with
// data/file-io and data/png (ADR-0002).

import { downloadBlob } from '$lib/data/file-io'
import { encodePng } from '$lib/data/png'
import { buildPngPixels, buildWavBytes } from '$lib/logic/serum-export'
import type { Frame } from '$lib/types'

const WAV_FILENAME = 'formulalab-wavetable.wav'
const PNG_FILENAME = 'formulalab-wavetable.png'

/** Download the wavetable as a Serum-compatible .wav (clm chunk). */
export function exportWavetableWav(table: Frame[]): void {
  downloadBlob(buildWavBytes(table), WAV_FILENAME, 'audio/wav')
}

/** Download the wavetable as a Serum Image Import .png. */
export async function exportWavetablePng(table: Frame[]): Promise<void> {
  const blob = await encodePng(buildPngPixels(table))
  if (blob) downloadBlob(blob, PNG_FILENAME, 'image/png')
}
