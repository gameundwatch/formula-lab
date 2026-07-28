import type { Frame } from '$lib/types'

const WORKLET_URL = `${import.meta.env.BASE_URL}wavetable-processor.js`
const OUTPUT_GAIN = 0.22

export interface PlayerParams {
  getTable(): Frame[]
  getFreqHz(): number
  getPos(): number
}

export class WavetablePlayer {
  isPlaying = $state(false)
  /** Why playback is producing no sound, shown next to Play. Empty when healthy. */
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

  preload(): Promise<void> {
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
    this.isPlaying = true

    this.resumeInGesture(ac)

    if (this.isModuleReady) this.attach(ac)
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

  /** Reads every getter before bailing out: `$effect` only tracks what it reads. */
  sync(): void {
    const pos = this.params.getPos()
    const freqHz = this.params.getFreqHz()
    const table = this.params.getTable()

    const node = this.node
    if (!node) return
    if (!table.length) this.status = 'no wavetable — check the formula'
    else if (this.status.startsWith('no wavetable')) this.status = ''
    const posParam = node.parameters.get('pos')
    if (posParam) posParam.value = pos
    const freqParam = node.parameters.get('freqHz')
    if (freqParam) freqParam.value = freqHz
    if (table !== this.lastTable) {
      this.lastTable = table
      node.port.postMessage(table)
    }
  }
}
