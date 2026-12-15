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
        { type: 'wave', src: 'a' },
        { type: 'phase', src: 'b', isMuted: 1 },
        { type: 'filter', src: 'c' }, // pre-v0.4.0 type -> dropped, never remapped
        { type: 'wave', src: 5 },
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

describe('output modes in a preset (v0.9.0 §6)', () => {
  it('round-trips the stages’, Base’s and Out’s modes', () => {
    const preset = buildPreset(
      'n',
      'q==1',
      [{ type: 'wave', src: 'in', isMuted: false, output: 'clamp' }],
      { base: 'raw', out: 'clamp' },
    )
    const back = parsePreset(presetToJson(preset))
    expect(back?.chain[0].output).toBe('clamp')
    expect(back?.output).toEqual({ base: 'raw', out: 'clamp' })
  })

  it('reads a preset without modes as the defaults (no field)', () => {
    const back = parsePreset(JSON.stringify({ base: 'q==1', chain: [{ type: 'wave', src: 'in' }] }))
    expect(back?.chain[0].output).toBeUndefined()
    expect(back?.output).toBeUndefined()
  })

  it('reads a raw Out as the default, since Out has no raw', () => {
    const back = parsePreset(JSON.stringify({ base: 'q==1', output: { base: 'raw', out: 'raw' } }))
    expect(back?.output).toEqual({ base: 'raw' })
  })

  it('drops an unknown mode', () => {
    const back = parsePreset(
      JSON.stringify({
        base: 'q==1',
        chain: [{ type: 'wave', src: 'in', output: 'loud' }],
        output: { out: 'x' },
      }),
    )
    expect(back?.chain[0].output).toBeUndefined()
    expect(back?.output).toBeUndefined()
  })
})
