import { beforeEach, describe, expect, it } from 'vitest'
import type { Preset, Stage } from '$lib/types'
import {
  buildPreset,
  loadWorkingState,
  parseChain,
  parsePreset,
  presetToJson,
  saveWorkingState,
} from './preset'
import { encodePresetToHash, parsePresetFromHash } from './share-link'

const chain: Stage[] = [
  { type: 'wave', src: 'sin(in*pi)', isMuted: false },
  { type: 'phase', src: '.005*p^2', isMuted: true },
]

describe('preset serializer', () => {
  it('round-trips build -> json -> parse', () => {
    const p = buildPreset('my patch', '(q==1)+(q==2)*.5', chain)
    const back = parsePreset(presetToJson(p))
    expect(back).toEqual<Preset>({
      formatVersion: 1,
      name: 'my patch',
      base: '(q==1)+(q==2)*.5',
      chain,
    })
  })

  it('parseChain keeps canonical, drops invalid, coerces isMuted', () => {
    expect(
      parseChain([
        { type: 'wave', src: 'a' }, // isMuted missing -> false
        { type: 'phase', src: 'b', isMuted: 1 }, // truthy -> true
        { type: 'filter', src: 'c' }, // pre-v0.4.0 type -> dropped, never remapped
        { type: 'wave', src: 5 }, // bad src -> dropped
        null,
      ]),
    ).toEqual([
      { type: 'wave', src: 'a', isMuted: false },
      { type: 'phase', src: 'b', isMuted: true },
    ])
  })

  it('parsePreset rejects missing/empty base', () => {
    expect(parsePreset('{"chain":[]}')).toBeNull()
    expect(parsePreset('{"base":"  "}')).toBeNull()
    expect(parsePreset('not json')).toBeNull()
  })
})

describe('working-state store (localStorage)', () => {
  beforeEach(() => localStorage.clear())
  it('saves and loads base + chain (no name)', () => {
    saveWorkingState('sin(2*pi*x)', chain)
    expect(loadWorkingState()).toEqual({ base: 'sin(2*pi*x)', chain })
  })
  it('returns null when empty', () => {
    expect(loadWorkingState()).toBeNull()
  })
})

describe('share-link (hash round-trip)', () => {
  it('encodes to hash and parses back', () => {
    const p = buildPreset('shared', 'q==1', chain)
    const hash = '#p=' + encodePresetToHash(p)
    expect(parsePresetFromHash(hash)).toEqual<Preset>({
      formatVersion: 1,
      name: 'shared',
      base: 'q==1',
      chain,
    })
  })
  it('returns null for a hash without p=', () => {
    expect(parsePresetFromHash('#foo=1')).toBeNull()
  })
})
