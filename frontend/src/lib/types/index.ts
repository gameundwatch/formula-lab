export type FormulaSpace = 'wave' | 'spectrum' | 'phase'

/** Saved in localStorage; the CSS for each id lives in app.css as [data-theme="<id>"]. */
export type ThemeId = 'default' | 'manuscript' | 'skeuo' | 'brutal'

export interface Stage {
  type: FormulaSpace
  src: string
  isMuted: boolean
}

export interface Preset {
  formatVersion: number
  name: string
  base: string
  chain: Stage[]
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
  phases: (Float32Array | null)[]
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
