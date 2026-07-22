// Deterministic, seedable rand streams for reproducible rand()/rrnd().
import type { RandStreams } from '$lib/types'

export function hash32(a: number): number {
  a |= 0
  a = Math.imul(a ^ (a >>> 16), 0x45d9f3b)
  a = Math.imul(a ^ (a >>> 16), 0x45d9f3b)
  return (a ^ (a >>> 16)) >>> 0
}

export interface RandState extends RandStreams {
  idx: number
  frame: number
}

/** Build a rand state bound to a seed (was a module-global SEED closure). */
export function makeR(seed: number): RandState {
  return {
    idx: 0,
    frame: 0,
    rand(site: number) {
      return (
        (hash32(seed ^ Math.imul(site + 1, 2654435761) ^ Math.imul(this.idx + 7, 40503)) /
          4294967295) *
          2 -
        1
      )
    },
    rrnd(site: number) {
      return (
        (hash32(
          seed ^
            Math.imul(site + 1, 2654435761) ^
            Math.imul(this.idx + 7, 40503) ^
            Math.imul(this.frame + 11, 83492791),
        ) /
          4294967295) *
          2 -
        1
      )
    },
  }
}
