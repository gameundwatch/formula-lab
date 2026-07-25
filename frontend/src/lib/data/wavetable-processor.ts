// AudioWorklet processor for the preview. Runs on the audio thread, so it can
// never read app state — the wavetable arrives by postMessage and the live
// controls arrive as AudioParams (ADR-0001). Until a new table arrives it keeps
// playing the previous one, which is what stops the dropout in ISSUE-001.
//
// Built separately by vite.worklet.config.ts into public/wavetable-processor.js:
// addModule() must be handed a file with zero import statements, because
// AudioWorklet scope does not support module imports in Safari.

import { renderBlock } from '$lib/logic/dsp/playback'
import type { Frame } from '$lib/types'

// Worklet globals — not in the DOM lib.
declare const sampleRate: number
declare const registerProcessor: (name: string, ctor: unknown) => void
declare const AudioWorkletProcessor: {
  new (): { readonly port: MessagePort }
}

interface ParamValues {
  pos: Float32Array
  freqHz: Float32Array
}

class WavetableProcessor extends AudioWorkletProcessor {
  private table: Frame[] = []
  private phase = 0

  static get parameterDescriptors() {
    return [
      // k-rate: one value per block, matching how the UI drives them
      { name: 'pos', defaultValue: 0, minValue: 0, maxValue: 255, automationRate: 'k-rate' },
      {
        name: 'freqHz',
        defaultValue: 65.41,
        minValue: 1,
        maxValue: 20000,
        automationRate: 'k-rate',
      },
    ]
  }

  constructor() {
    super()
    this.port.onmessage = (e: MessageEvent) => {
      this.table = e.data as Frame[]
    }
  }

  process(_inputs: Float32Array[][], outputs: Float32Array[][], parameters: ParamValues): boolean {
    const out = outputs[0]?.[0]
    if (out) {
      this.phase = renderBlock(
        out,
        this.table,
        parameters.pos[0],
        parameters.freqHz[0],
        sampleRate,
        this.phase,
      )
    }
    return true
  }
}

registerProcessor('wavetable', WavetableProcessor)
