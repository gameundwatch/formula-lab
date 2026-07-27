// App state (Svelte 5 runes). Single reactive store shared across the UI shell.
// Diagram 3: domain state (base/chain/name) + runtime (seed) + ui-local
// (pos/note/zoom/editTarget); the Wavetable is derived.

import { saveWorkingState } from '$lib/data/preset'
import { saveSnippets } from '$lib/data/snippet-store'
import { generate } from '$lib/logic/dsp/generate'
import { unformatFormula } from '$lib/logic/format'
import { getFormulaSpace, varsFor } from '$lib/logic/formula/language'
import { loadInitialState } from '$lib/services/preset'
import type { EditTarget, FormulaSpace, Snippet, Stage, Wavetable } from '$lib/types'

/** Badge cycle order (ADR-0004). */
const SPACE_CYCLE: FormulaSpace[] = ['wave', 'spectrum', 'phase']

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
    if (!base?.trim()) return { wt: null as Wavetable | null, err: 'Base式を入力してください' }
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

  /** Base has no recorded space — its text is the only source (ADR-0004). */
  get baseSpace(): FormulaSpace {
    return getFormulaSpace(this.base) ?? 'wave'
  }

  /** Allowed variables for a formula (autocomplete filtering). */
  varsFor(space: FormulaSpace, isBase = false): Set<string> {
    return varsFor(space, isBase)
  }

  /** Set a specific formula's source (each row owns its own value). */
  setBaseSrc(src: string): void {
    this.base = src
    this.persist()
  }
  setStageSrc(i: number, src: string): void {
    const s = this.chain[i]
    if (s) {
      s.src = src
      // last action wins: an edit that names a space re-derives the stage's kind
      const space = getFormulaSpace(src)
      if (space) s.type = space
      this.persist()
    }
  }

  /** Badge click: step to the next space, formula untouched (ADR-0004). */
  cycleStageSpace(i: number): void {
    const s = this.chain[i]
    if (s) {
      s.type = SPACE_CYCLE[(SPACE_CYCLE.indexOf(s.type) + 1) % SPACE_CYCLE.length]
      this.persist()
    }
  }

  reseed(): void {
    this.seed = (Math.random() * 0xffffffff) >>> 0
  }

  addStage(type: FormulaSpace = 'wave'): void {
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
  /** Persist the snippet dictionary (see persist(): the store writes its own state). */
  persistSnippets(): void {
    saveSnippets(this.snippets)
  }

  init(): void {
    const initial = loadInitialState()
    this.snippets = initial.snippets
    const restored = initial.restored
    if (!restored) return
    this.base = restored.base
    this.chain = restored.chain
    if (restored.name) this.presetName = restored.name
    if (initial.fromShareLink) this.persist()
  }
}

export const app = new AppState()
