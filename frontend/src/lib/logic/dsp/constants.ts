// Frame geometry. Dependency-free so the AudioWorklet bundle can take N
// without dragging in the parser and the builtins table.

export const N = 2048 // samples per frame (matches Serum clm frame length)
export const BINS = 512 // spectrum bins
