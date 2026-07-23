// App state (Svelte 5 runes). Single reactive store shared across the UI shell.
// Diagram 3: domain state (base/chain/name) + runtime (seed) + ui-local
// (pos/note/scan/zoom/editTarget); the Wavetable is derived.

import { loadWorkingState, saveWorkingState } from '$lib/data/preset'
import { parsePresetFromHash } from '$lib/data/share-link'
import { loadSnippets } from '$lib/data/snippet-store'
import { generate } from '$lib/logic/dsp/generate'
import { unformatFormula } from '$lib/logic/format'
import { IN_VARS, PHASE_VARS, VARS } from '$lib/logic/formula/language'
import type { EditTarget, Snippet, Stage, Wavetable } from '$lib/types'

const DEFAULT_BASE =
  '(q==1)+(q==2)*.7+((q%5==0)*(5/q)^.4+(q%6==0)*(6/q)^.4)*1.3*(.4+.6*(.5+.5*sin(2*pi*y+q*3))^2)'

class AppState {
  // domain state
  base = $state(DEFAULT_BASE)
  chain = $state<Stage[]>([])
  presetName = $state('')
  // runtime
  seed = $state(0xc0ffee)
  // ui-local
  frameCount = $state(64)
  pos = $state(0)
  noteHz = $state(65.41) // C2
  scan = $state('off') // 'off' | '1' | '3' | '6'
  zoom = $state(128)
  editTarget = $state<EditTarget>({ kind: 'base' })
  // bumped when the chord-tone set changes, to re-tint spectrum/phase views
  chordVersion = $state(0)
  // snippet dictionary
  snippets = $state<Snippet[]>([])
  showSnippets = $state(false)

  // derived wavetable (+ error) — recomputes when base/chain/seed/frameCount change
  private result = $derived.by(() => {
    const base = this.base
    if (!base || !base.trim())
      return { wt: null as Wavetable | null, err: 'Base式を入力してください' }
    try {
      return {
        wt: generate(base, this.chain, { seed: this.seed, frameCount: this.frameCount }),
        err: '',
      }
    } catch (e) {
      return { wt: null as Wavetable | null, err: (e as Error).message }
    }
  })

  get wavetable(): Wavetable | null {
    return this.result.wt
  }
  get error(): string {
    return this.result.err
  }

  /** Canonical (whitespace-stripped) Base — what gets pasted into Serum / serialized. */
  get canonicalBase(): string {
    return unformatFormula(this.base)
  }

  /** Allowed variables for a stage's formula (autocomplete filtering). */
  varsForStage(type: Stage['type']): Set<string> {
    return type === 'filter' ? IN_VARS : PHASE_VARS
  }

  /** Allowed variables for the formula currently open in the Editor. */
  get activeVars(): Set<string> {
    const t = this.editTarget
    if (t.kind === 'base') return VARS
    const s = this.chain[t.i]
    return s ? this.varsForStage(s.type) : VARS
  }

  /** The formula currently open in the Editor. */
  get activeSrc(): string {
    const t = this.editTarget
    return t.kind === 'base' ? this.base : (this.chain[t.i]?.src ?? '')
  }

  setActiveSrc(src: string): void {
    const t = this.editTarget
    if (t.kind === 'base') this.base = src
    else if (this.chain[t.i]) this.chain[t.i].src = src
    this.persist()
  }

  /** Set a specific formula's source (used by the inline summary-row inputs). */
  setBaseSrc(src: string): void {
    this.base = src
    this.persist()
  }
  setStageSrc(i: number, src: string): void {
    const s = this.chain[i]
    if (s) {
      s.src = src
      this.persist()
    }
  }

  reseed(): void {
    this.seed = (Math.random() * 0xffffffff) >>> 0
  }

  addStage(type: Stage['type']): void {
    this.chain.push({ type, src: '', isMuted: false })
    this.editTarget = { kind: 'stage', i: this.chain.length - 1 }
    this.persist()
  }

  removeStage(i: number): void {
    this.chain.splice(i, 1)
    if (this.editTarget.kind === 'stage') {
      if (this.editTarget.i === i) this.editTarget = { kind: 'base' }
      else if (this.editTarget.i > i) this.editTarget = { kind: 'stage', i: this.editTarget.i - 1 }
    }
    this.persist()
  }

  moveStage(from: number, to: number): void {
    if (from === to) return
    // keep the Editor pointed at the same stage after indices shift
    const openStage = this.editTarget.kind === 'stage' ? this.chain[this.editTarget.i] : null
    const [s] = this.chain.splice(from, 1)
    this.chain.splice(to, 0, s)
    if (openStage) {
      const ni = this.chain.indexOf(openStage)
      this.editTarget = ni >= 0 ? { kind: 'stage', i: ni } : { kind: 'base' }
    }
    this.persist()
  }

  toggleMute(i: number): void {
    if (this.chain[i]) {
      this.chain[i].isMuted = !this.chain[i].isMuted
      this.persist()
    }
  }

  persist(): void {
    saveWorkingState(this.canonicalBase, this.chain)
  }

  /** Boot: URL hash preset takes precedence, else localStorage, else defaults. */
  init(): void {
    this.snippets = loadSnippets()
    const fromHash = parsePresetFromHash()
    if (fromHash) {
      this.base = fromHash.base
      this.chain = fromHash.chain
      if (fromHash.name) this.presetName = fromHash.name
      this.persist()
    } else {
      const saved = loadWorkingState()
      if (saved) {
        this.base = saved.base
        this.chain = saved.chain
      }
    }
  }
}

export const app = new AppState()
