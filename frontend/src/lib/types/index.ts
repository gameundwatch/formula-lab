export type FormulaSpace = 'wave' | 'spectrum' | 'phase'

/** The CSS for each built-in theme lives in app.css as [data-theme="<id>"]. */
export type BuiltinThemeId = 'default' | 'manuscript' | 'skeuo' | 'brutal'

/** Saved in localStorage: a built-in id, or `custom:<n>` for a theme the user made. */
export type ThemeId = BuiltinThemeId | `custom:${string}`

/** The seven colours a user picks; every other colour of the theme is derived from them. */
export interface ThemeColors {
  background: string
  panel: string
  line: string
  text: string
  primary: string
  accent: string
  /** Secondary buttons and the decorations (title, waveform end, Frames) */
  secondary: string
}

/**
 * The tone of the colours that carry a meaning (the spaces, the parts of a formula,
 * the status messages). Their hues are fixed; a theme only sets how light and how
 * vivid they are.
 */
export interface ThemeTone {
  /** OKLCH lightness, 0..1 */
  lightness: number
  /** OKLCH chroma */
  chroma: number
}

export type ThemeShadow = 'none' | 'soft' | 'raised' | 'hard'

/** The text on the primary colour: `auto` picks white or black by how light the primary is. */
export type ThemeOnPrimary = 'auto' | 'white' | 'black'

/** What a user-made theme holds, and what a theme file carries. */
export interface ThemeSpec {
  name: string
  colors: ThemeColors
  tone: ThemeTone
  /** px */
  radius: number
  /** px: 1, 2 or 3 */
  lineWidth: number
  shadow: ThemeShadow
  /** Whether filled buttons (Save, Export, Play, a chip that is on) get a line around them */
  outline: boolean
  /** `#rrggbb`: the colour of every shadow (soft ones use it translucent) */
  shadowColor: string
  onPrimary: ThemeOnPrimary
}

export interface CustomTheme extends ThemeSpec {
  id: `custom:${string}`
}

/**
 * How a formula's output is taken (v0.9.0 §6): as it is, clamped to the range Serum 2
 * clamps to, or scaled so its largest value over all frames is 1.
 */
export type OutputMode = 'raw' | 'clamp' | 'normalize'

export interface Stage {
  type: FormulaSpace
  src: string
  isMuted: boolean
  /** Absent: the space's default (`defaultOutput`) */
  output?: OutputMode
}

/**
 * The final Out's mode: no `raw`, since the last formula's own mode already passes its
 * values through, so a raw Out would change nothing.
 */
export type OutMode = Exclude<OutputMode, 'raw'>

/** The Base formula's and the final Out's modes. Absent: the defaults. */
export interface SignalOutputs {
  base?: OutputMode
  out?: OutMode
}

export interface Preset {
  formatVersion: number
  name: string
  base: string
  chain: Stage[]
  output?: SignalOutputs
}

export interface Snippet {
  label: string
  insert: string
  /** An empty array and `undefined` mean the same thing: no tags. */
  tags?: string[]
}

export type Frame = Float32Array

export interface Wavetable {
  table: Frame[]
  spectra: Float32Array[]
  /**
   * Per frame, the phase of each harmonic of the output (after Out), from the same FFT as
   * `spectra`: index q = 1..BINS, in cycles, sine basis (as the Phase stage), wrapped to
   * [-0.5, 0.5). NaN where the harmonic is too quiet to have a meaningful phase (below
   * PHASE_MIN_REL_MAGNITUDE of the frame's largest magnitude) and at index 0.
   */
  phases: Float32Array[]
  isSpectral: boolean
}

export type EditTarget = { kind: 'base' } | { kind: 'stage'; i: number } | { kind: 'none' }

export interface RandStreams {
  rand(site: number): number
  rrnd(site: number): number
}

export interface VfHelpers {
  min(a: number[]): number
  max(a: number[]): number
  sum(a: number[]): number
  avg(a: number[]): number
  /** `%` as Serum 2 defines it: an integer remainder of the rounded operands */
  mod(a: number, b: number): number
}

export type CompiledFn = (
  x: number,
  w: number,
  y: number,
  z: number,
  q: number,
  R: RandStreams,
  VF: VfHelpers,
  IN: number,
) => number

/**
 * A kind of viewer. Each kind is shown at most once, so the kind also names the
 * viewer on screen. The list shown and its order are kept per browser, never in a
 * preset.
 */
export type ViewerKind =
  | 'waveform-2d'
  | 'waveform-3d'
  | 'spectral-amp'
  | 'spectral-phase'
  | 'spectral-amp-map'
export type ViewerKind =
  | 'waveform-2d'
  | 'waveform-3d'
  | 'spectral-amp'
  | 'spectral-phase'
  | 'spectral-phase-map'
export type ViewerKind =
  | 'waveform-2d'
  | 'waveform-3d'
  | 'spectral-amp'
  | 'spectral-phase'
  | 'waveform-stats'
export type ViewerKind =
  | 'waveform-2d'
  | 'waveform-3d'
  | 'spectral-amp'
  | 'spectral-phase'
  | 'waveform-polar'
export type ViewerKind =
  | 'waveform-2d'
  | 'waveform-3d'
  | 'spectral-amp'
  | 'spectral-phase'
  | 'spectral-contour'
export type ViewerKind =
  | 'waveform-2d'
  | 'waveform-3d'
  | 'spectral-amp'
  | 'spectral-phase'
  | 'spectral-interval'
