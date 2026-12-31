import { saveWorkingState } from '$lib/data/preset'
import { saveSnippets } from '$lib/data/snippet-store'
import { saveCustomThemes, saveTheme } from '$lib/data/theme-store'
import { saveViewers } from '$lib/data/viewer-store'
import { generate } from '$lib/logic/dsp/generate'
import { unformatFormula } from '$lib/logic/format'
import { getFormulaSpace, serumReadsDifferently, varsFor } from '$lib/logic/formula/language'
import { loadInitialState } from '$lib/services/preset'
import { isCustomThemeId, loadCustomThemes, loadTheme } from '$lib/services/theme'
import { loadViewers } from '$lib/services/viewer'
import type {
  CustomTheme,
  EditTarget,
  FormulaSpace,
  OutMode,
  OutputMode,
  SignalOutputs,
  Snippet,
  Stage,
  ThemeId,
  ViewerKind,
  Wavetable,
} from '$lib/types'

const SPACE_CYCLE: FormulaSpace[] = ['wave', 'spectrum', 'phase']

const DEFAULT_BASE =
  '(q==1)+(q==2)*.7+((q%5==0)*(5/q)^.4+(q%6==0)*(6/q)^.4)*1.3*(.4+.6*(.5+.5*sin(2*pi*z+q*3))^2)'

class AppState {
  // domain state
  base = $state(DEFAULT_BASE)
  chain = $state<Stage[]>([])
  presetName = $state('')
  /** The Base's and the final Out's output modes (v0.9.0 §6); absent = default */
  output = $state<SignalOutputs>({})
  // runtime
  seed = $state(0xc0ffee)
  // ui-local
  frameCount = $state(64)
  pos = $state(0)
  noteHz = $state(65.41) // C2
  zoom = $state(128)
  editTarget = $state<EditTarget>({ kind: 'base' })
  chordVersion = $state(0)
  /** The viewers on screen, in order. Read before mount so the first paint has them. */
  viewers = $state<ViewerKind[]>(loadViewers())
  // snippet dictionary
  snippets = $state<Snippet[]>([])
  showSnippets = $state(false)
  snippetDraft = $state('')
  // read before mount so the first paint already uses it
  customThemes = $state<CustomTheme[]>(loadCustomThemes())
  theme = $state<ThemeId>(resolveTheme(loadTheme(), this.customThemes))
  /** Bumped whenever <html> gets new theme colours, so the canvas views redraw. */
  themeVersion = $state(0)
  /** The theme panel: a new theme, or the user theme being edited. */
  themeEditor = $state<{ mode: 'new' } | { mode: 'edit'; id: CustomTheme['id'] } | null>(null)

  private result = $derived.by(() => {
    const base = this.base
    if (!base?.trim()) return { wt: null as Wavetable | null, err: 'Enter a Base formula' }
    try {
      return {
        wt: generate(base, this.chain, {
          seed: this.seed,
          frameCount: this.frameCount,
          output: this.output,
        }),
        err: '',
      }
    } catch (e) {
      return { wt: null as Wavetable | null, err: (e as Error).message }
    }
  })

  get wavetable(): Wavetable | null {
    return this.result.wt
  }
  /** Where Serum 2 would read a formula differently, one line per finding. */
  get serumNotes(): string[] {
    const notes = serumReadsDifferently(this.canonicalBase).map((m) => `Base: ${m}`)
    this.chain.forEach((s, i) => {
      if (s.isMuted) return
      for (const m of serumReadsDifferently(s.src)) notes.push(`Stage ${i + 1}: ${m}`)
    })
    return notes
  }

  get error(): string {
    return this.result.err
  }

  get canonicalBase(): string {
    return unformatFormula(this.base)
  }

  get baseSpace(): FormulaSpace {
    return getFormulaSpace(this.base) ?? 'wave'
  }

  varsFor(space: FormulaSpace, isBase = false): Set<string> {
    return varsFor(space, isBase)
  }

  setBaseSrc(src: string): void {
    this.base = src
    this.persist()
  }
  setStageSrc(i: number, src: string): void {
    const s = this.chain[i]
    if (s) {
      s.src = src
      const space = getFormulaSpace(src)
      if (space) s.type = space
      this.persist()
    }
  }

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
    const openStage = this.editTarget.kind === 'stage' ? this.chain[this.editTarget.i] : null
    const [s] = this.chain.splice(from, 1)
    this.chain.splice(to, 0, s)
    if (openStage) {
      const ni = this.chain.indexOf(openStage)
      this.editTarget = ni >= 0 ? { kind: 'stage', i: ni } : { kind: 'base' }
    }
    this.persist()
  }

  setStageOutput(i: number, mode: OutputMode): void {
    if (this.chain[i]) {
      this.chain[i].output = mode
      this.persist()
    }
  }

  setBaseOutput(mode: OutputMode): void {
    this.output = { ...this.output, base: mode }
    this.persist()
  }

  setOutOutput(mode: OutMode): void {
    this.output = { ...this.output, out: mode }
    this.persist()
  }

  toggleMute(i: number): void {
    if (this.chain[i]) {
      this.chain[i].isMuted = !this.chain[i].isMuted
      this.persist()
    }
  }

  persist(): void {
    saveWorkingState(this.canonicalBase, this.chain, this.output)
  }

  persistSnippets(): void {
    saveSnippets(this.snippets)
  }

  persistTheme(): void {
    saveTheme(this.theme)
  }

  addViewer(kind: ViewerKind): void {
    if (this.viewers.includes(kind)) return
    this.viewers = [...this.viewers, kind]
    this.persistViewers()
  }

  removeViewer(kind: ViewerKind): void {
    this.viewers = this.viewers.filter((k) => k !== kind)
    this.persistViewers()
  }

  persistViewers(): void {
    saveViewers(this.viewers)
  }

  persistCustomThemes(): void {
    saveCustomThemes(this.customThemes)
  }

  init(): void {
    const initial = loadInitialState()
    this.snippets = initial.snippets
    const restored = initial.restored
    if (!restored) return
    this.base = restored.base
    this.chain = restored.chain
    this.output = restored.output ?? {}
    if (restored.name) this.presetName = restored.name
    if (initial.fromShareLink) this.persist()
  }
}

/** A saved user theme that no longer exists falls back to the default. */
function resolveTheme(id: ThemeId, customs: CustomTheme[]): ThemeId {
  if (isCustomThemeId(id) && !customs.some((t) => t.id === id)) return 'default'
  return id
}

export const app = new AppState()
