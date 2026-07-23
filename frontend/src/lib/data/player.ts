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
    // Mark playing synchronously so the UI reflects intent immediately.
    this.playing = true
    // Safari: the context starts 'suspended' and must be resumed WITHIN the user
    // gesture AND allowed to finish before the ScriptProcessor will output sound.
    // resume() is invoked here synchronously (still inside the click), then awaited.
    if (ac.state !== 'running') {
      try {
        await ac.resume()
      } catch {
        /* resume rejected (no gesture / blocked) */
      }
    }
    if (!this.playing || this.node) return // stopped (or already started) during the await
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
  }

  stop(): void {
    if (this.node) {
      this.node.disconnect()
      this.node = null
    }
    this.playing = false
  }
}
