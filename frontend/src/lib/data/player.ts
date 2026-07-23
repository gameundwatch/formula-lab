// Data-access: real-time preview via Web Audio.
// NOTE: uses ScriptProcessorNode (deprecated) to faithfully reproduce the
// original. The AudioWorklet migration is isolated to this file — see
// issues.md ISSUE-001 (audio dropout on main-thread contention).

import { N } from '$lib/logic/dsp/generate'
import type { Frame } from '$lib/types'

const AUDIO_BLOCK_SIZE = 2048 // ScriptProcessor buffer size (samples)

/** Live parameters read on each audio block (kept out of this module). */
export interface PlayerParams {
  getTable(): Frame[]
  getFreqHz(): number
  getScanHz(): number // 0 = off
  getPos(): number
  onScanPos(pos: number): void // reflect auto-scan back onto the UI slider
}

export class WavetablePlayer {
  private params: PlayerParams
  private ac: AudioContext | null = null
  private node: ScriptProcessorNode | null = null
  private phase = 0
  private scanPhase = 0
  private playing = false

  constructor(params: PlayerParams) {
    this.params = params
  }

  get isPlaying(): boolean {
    return this.playing
  }

  async start(): Promise<void> {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!this.ac) this.ac = new Ctor()
    const ac = this.ac
    if (this.node) return // already playing
    this.playing = true

    // Safari/iOS: build and connect the audio graph SYNCHRONOUSLY inside the
    // user gesture — WebKit will not fire onaudioprocess for a ScriptProcessor
    // created in a later microtask (after `await`). Then unlock with a silent
    // buffer + resume, both still within the gesture.
    const node = ac.createScriptProcessor(AUDIO_BLOCK_SIZE, 1, 1)
    const gain = ac.createGain()
    gain.gain.value = 0.22
    node.onaudioprocess = (e) => {
      const out = e.outputBuffer.getChannelData(0)
      const table = this.params.getTable()
      const freq = this.params.getFreqHz()
      const scanHz = this.params.getScanHz()
      const F = table.length
      for (let i = 0; i < out.length; i++) {
        if (!F) {
          out[i] = 0
          continue
        }
        let posf: number
        if (scanHz > 0) {
          this.scanPhase += scanHz / ac.sampleRate
          const tri = Math.abs((this.scanPhase % 1) * 2 - 1) // 0..1..0
          posf = (1 - tri) * (F - 1)
        } else {
          posf = this.params.getPos()
        }
        const f0 = Math.min(F - 1, Math.floor(posf))
        const f1 = Math.min(F - 1, f0 + 1)
        const ft = posf - f0
        this.phase += freq / ac.sampleRate
        this.phase -= Math.floor(this.phase)
        const sp = this.phase * N
        const s0 = Math.floor(sp) % N
        const s1 = (s0 + 1) % N
        const st = sp - s0
        const a = table[f0][s0] * (1 - st) + table[f0][s1] * st
        const b = table[f1][s0] * (1 - st) + table[f1][s1] * st
        out[i] = a * (1 - ft) + b * ft
      }
      if (scanHz > 0) {
        const tri = Math.abs((this.scanPhase % 1) * 2 - 1)
        const fpos = Math.round((1 - tri) * (F - 1))
        this.params.onScanPos(fpos)
      }
    }
    node.connect(gain)
    gain.connect(ac.destination)
    this.node = node

    // silent 1-frame buffer kick — unlocks WebKit audio where resume() alone won't
    try {
      const buf = ac.createBuffer(1, 1, ac.sampleRate)
      const kick = ac.createBufferSource()
      kick.buffer = buf
      kick.connect(ac.destination)
      kick.start(0)
    } catch {
      /* ignore */
    }
    // resume the (possibly suspended) context; called in-gesture, then awaited
    if (ac.state !== 'running') {
      try {
        await ac.resume()
      } catch {
        /* resume blocked */
      }
    }
    // torn down while awaiting? clean up.
    if (!this.playing) this.stop()
  }

  stop(): void {
    if (this.node) {
      this.node.disconnect()
      this.node = null
    }
    this.playing = false
  }
}
