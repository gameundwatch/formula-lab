// Data-access: real-time preview via Web Audio (AudioWorklet).
// The worklet runs on the audio thread and cannot read app state, so this is a
// PUSH contract: params travel as AudioParams, the table by postMessage, and
// the UI drives it with a single $effect calling sync(). See ADR-0001.

import type { Frame } from '$lib/types'

const WORKLET_URL = `${import.meta.env.BASE_URL}wavetable-processor.js`
const OUTPUT_GAIN = 0.22

/** Live parameters read on each sync (kept out of this module). */
export interface PlayerParams {
  getTable(): Frame[]
  getFreqHz(): number
  getPos(): number
}

export class WavetablePlayer {
  /** Reactive so the UI can render the Play/Stop label without mirroring it. */
  isPlaying = $state(false)

  private params: PlayerParams
  private ac: AudioContext | null = null
  private node: AudioWorkletNode | null = null
  private gain: GainNode | null = null
  private lastTable: Frame[] | null = null

  constructor(params: PlayerParams) {
    this.params = params
  }

  /**
   * Create the (suspended) AudioContext and load the worklet module at startup.
   * This exists so that start() can construct the node SYNCHRONOUSLY inside the
   * user gesture: WebKit will not start audio for a node built after an `await`
   * (issues.md ISSUE-002). Loading lazily on Play would reintroduce that bug.
   */
  async preload(): Promise<void> {
    if (this.ac) return
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    const ac = new Ctor()
    await ac.audioWorklet.addModule(WORKLET_URL)
    this.ac = ac
  }

  start(): void {
    const ac = this.ac
    if (!ac) {
      // Only reachable by clicking Play before preload() resolves (a few ms
      // after page load). Rare enough to accept the async path here.
      void this.preload().then(() => this.start())
      return
    }
    if (this.node) return

    // Everything below stays synchronous — see preload().
    const node = new AudioWorkletNode(ac, 'wavetable', {
      numberOfInputs: 0,
      numberOfOutputs: 1,
      outputChannelCount: [1],
    })
    const gain = ac.createGain()
    gain.gain.value = OUTPUT_GAIN
    node.connect(gain)
    gain.connect(ac.destination)
    this.node = node
    this.gain = gain
    this.lastTable = null
    this.sync()
    this.isPlaying = true

    // silent 1-frame buffer kick — unlocks WebKit audio where resume() alone won't
    try {
      const kick = ac.createBufferSource()
      kick.buffer = ac.createBuffer(1, 1, ac.sampleRate)
      kick.connect(ac.destination)
      kick.start(0)
    } catch {
      /* ignore */
    }
    if (ac.state !== 'running') void ac.resume()
  }

  stop(): void {
    this.node?.disconnect()
    this.gain?.disconnect()
    this.node = null
    this.gain = null
    this.isPlaying = false
  }

  toggle(): void {
    if (this.isPlaying) this.stop()
    else this.start()
  }

  /**
   * Push the current params to the worklet. Called from a `$effect`, so it must
   * read every getter BEFORE bailing out — otherwise Svelte tracks nothing while
   * stopped and never re-runs once playback starts.
   */
  sync(): void {
    const pos = this.params.getPos()
    const freqHz = this.params.getFreqHz()
    const table = this.params.getTable()

    const node = this.node
    if (!node) return
    const posParam = node.parameters.get('pos')
    if (posParam) posParam.value = pos
    const freqParam = node.parameters.get('freqHz')
    if (freqParam) freqParam.value = freqHz
    // structured-clone copy; the table is only rebuilt when generate() reruns
    if (table !== this.lastTable) {
      this.lastTable = table
      node.port.postMessage(table)
    }
  }
}
