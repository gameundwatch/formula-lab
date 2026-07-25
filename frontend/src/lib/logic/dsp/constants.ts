// Frame geometry. Split out from generate.ts so the AudioWorklet bundle can
// take N without pulling in the parser and the builtins table (ADR-0001).

export const N = 2048 // samples per frame (matches Serum clm frame length)
export const BINS = 512 // spectrum bins
