// Canonical domain types (ubiquitous ledger — Diagram 2 shapes + logic types).

/**
 * The variable space a formula lives in — the three are mutually exclusive.
 * Derived from the formula's text where the text says so; recorded on a Stage
 * for the formulas that do not (see ADR-0004).
 */
export type FormulaSpace = 'wave' | 'spectrum' | 'phase'

/** One processing stage of the chain. Its space is also its kind. */
export interface Stage {
  type: FormulaSpace
  src: string
  isMuted: boolean
}

/** The save/share unit. */
export interface Preset {
  formatVersion: number
  name: string
  base: string
  chain: Stage[]
}

export type SnippetCategory = 'basic' | 'spectrum' | 'modulator' | 'additive' | 'q-map' | 'phase'

/** The runtime form of SnippetCategory (display order). */
export const SNIPPET_CATEGORIES: SnippetCategory[] = [
  'basic',
  'spectrum',
  'modulator',
  'additive',
  'q-map',
  'phase',
]

/** A reusable formula fragment insertable via completion. */
export interface Snippet {
  label: string
  category: SnippetCategory
  insert: string
  sel?: [number, number]
  caret?: number
}

/** A single waveform slice of the wavetable (N samples). */
export type Frame = Float32Array

/** Generation result (derived runtime data — Diagram 3, not persisted). */
export interface Wavetable {
  table: Frame[]
  spectra: Float32Array[]
  phases: (Float32Array | null)[]
  isSpectral: boolean
}

/** What the Editor currently has open. `none` = nothing (a stage is being dragged). */
export type EditTarget = { kind: 'base' } | { kind: 'stage'; i: number } | { kind: 'none' }

/** Deterministic rand streams handed to a compiled formula. */
export interface RandStreams {
  rand(site: number): number
  rrnd(site: number): number
}

/** Variadic-function helpers injected into a compiled formula. */
export interface VfHelpers {
  min(a: number[]): number
  max(a: number[]): number
  sum(a: number[]): number
  avg(a: number[]): number
}

/** Signature of a compiled formula. */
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
