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
  /**
   * Why playback is not producing sound, shown next to Play. Empty when healthy.
   * Silence has several indistinguishable causes (the context never leaving
   * suspended, a rejected resume, an empty wavetable), and the environments
   * where it happens are often ones you cannot attach a Web Inspector to.
   */
  status = $state('')

  private params: PlayerParams
  private ac: AudioContext | null = null
  private node: AudioWorkletNode | null = null
  private gain: GainNode | null = null
  private lastTable: Frame[] | null = null
  private loading: Promise<void> | null = null
  private isModuleReady = false

  constructor(params: PlayerParams) {
    this.params = params
  }

  /**
   * Create the AudioContext and start loading the worklet module.
   *
   * The context is published SYNCHRONOUSLY, before the module has arrived, and
   * that ordering is the whole point: what WebKit requires is that `resume()`
   * happen inside the user gesture. Publishing the context only after
   * `addModule()` resolved left a window — the length of a network fetch — in
   * which Play had no context to resume, so the unlock landed outside the
   * gesture and playback was silent. Locally the fetch takes a millisecond and
   * the window never opens; over the network it does.
   */
  preload(): Promise<void> {
    // Cache the PROMISE, not the resolved context: while the module is still in
    // flight — or after it failed — a second call must not build another
    // AudioContext, because Safari caps how many one page may hold.
    this.loading ??= (async () => {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      const ac = new Ctor()
      this.ac = ac
      await ac.audioWorklet.addModule(WORKLET_URL)
      this.isModuleReady = true
    })().catch((e: Error) => {
      this.status = `audio init failed: ${e.message}`
      throw e
    })
    return this.loading
  }

  start(): void {
    this.status = ''
    const loading = this.preload() // no-op once already started
    const ac = this.ac
    if (!ac) {
      this.status = 'audio unavailable'
      return
    }
    if (this.node) return
    // set before any await so stop() can cancel a still-pending attach
    this.isPlaying = true

    // Unlock FIRST, synchronously, while we are still inside the gesture.
    this.resumeInGesture(ac)

    if (this.isModuleReady) this.attach(ac)
    // Module still in flight: the context is already unlocked, so attaching a
    // moment later is safe — only the gesture-bound resume above had to be now.
    else loading.then(() => this.attach(ac)).catch(() => {})
  }

  private resumeInGesture(ac: AudioContext): void {
    // silent 1-frame buffer kick — unlocks WebKit audio where resume() alone won't
    try {
      const kick = ac.createBufferSource()
      kick.buffer = ac.createBuffer(1, 1, ac.sampleRate)
      kick.connect(ac.destination)
      kick.start(0)
    } catch {
      /* ignore */
    }
    if (ac.state === 'running') return
    ac.resume().then(
      () => {
        if (ac.state !== 'running') this.status = `audio context is ${ac.state}`
      },
      (e: Error) => {
        this.status = `audio resume failed: ${e.message}`
      },
    )
  }

  private attach(ac: AudioContext): void {
    if (this.node || !this.isPlaying) return // stopped while the module loaded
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
  }

  stop(): void {
    this.node?.disconnect()
    this.gain?.disconnect()
    this.node = null
    this.gain = null
    this.isPlaying = false
    this.status = ''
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
    // an empty table renders silence — the other way playback looks broken
    if (!table.length) this.status = 'no wavetable — check the formula'
    else if (this.status.startsWith('no wavetable')) this.status = ''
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
