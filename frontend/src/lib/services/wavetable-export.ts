import { downloadBlob } from '$lib/data/file-io'
import { encodePng } from '$lib/data/png'
import { buildPngPixels, buildWavBytes } from '$lib/logic/serum-export'
import type { Frame } from '$lib/types'

const WAV_FILENAME = 'formulalab-wavetable.wav'
const PNG_FILENAME = 'formulalab-wavetable.png'

export function exportWavetableWav(table: Frame[]): void {
  downloadBlob(buildWavBytes(table), WAV_FILENAME, 'audio/wav')
}

export async function exportWavetablePng(table: Frame[]): Promise<void> {
  const blob = await encodePng(buildPngPixels(table))
  if (blob) downloadBlob(blob, PNG_FILENAME, 'image/png')
}
