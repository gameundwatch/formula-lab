import { describe, expect, it } from 'vitest'
import { getFormulaSpace } from '$lib/logic/formula/language'
import { compile } from '$lib/logic/formula/parser'
import type { Snippet } from '$lib/types'
import {
  DEFAULT_SNIPPETS,
  exportSnippetsJson,
  importSnippets,
  normalizeImportedSnippet,
  normalizeTags,
} from './snippet-store'

describe('snippet normalize', () => {
  it('accepts a valid entry and drops the retired category field', () => {
    expect(normalizeImportedSnippet({ label: 'foo', category: 'additive', insert: 'q*2' })).toEqual(
      {
        label: 'foo',
        insert: 'q*2',
      },
    )
  })
  it('keeps tags, lowercased and deduped', () => {
    expect(
      normalizeImportedSnippet({ label: 'bar', insert: 'x', tags: ['Filter', 'filter', 'MOTION'] }),
    ).toEqual({ label: 'bar', insert: 'x', tags: ['filter', 'motion'] })
  })
  it('rejects non-identifier labels and empty inserts', () => {
    expect(normalizeImportedSnippet({ label: '9bad', insert: 'x' })).toBeNull()
    expect(normalizeImportedSnippet({ label: 'ok', insert: '   ' })).toBeNull()
    expect(normalizeImportedSnippet(null)).toBeNull()
  })
  it('keeps the snippet when every tag is unusable', () => {
    expect(normalizeImportedSnippet({ label: 'ok', insert: 'x', tags: ['1no', 42] })).toEqual({
      label: 'ok',
      insert: 'x',
    })
  })
})

describe('tag normalize', () => {
  it('drops tags that are not identifiers, keeping the rest', () => {
    expect(normalizeTags(['ok', '1no', 'has space', 'a-b', '', 'fine_2'])).toEqual(['ok', 'fine_2'])
  })
  it('drops a 33-character tag and keeps a 32-character one', () => {
    const keep = 'a'.repeat(32)
    expect(normalizeTags([keep, 'b'.repeat(33)])).toEqual([keep])
  })
  it('stops at eight tags', () => {
    expect(normalizeTags(['t1', 't2', 't3', 't4', 't5', 't6', 't7', 't8', 't9'])).toEqual([
      't1',
      't2',
      't3',
      't4',
      't5',
      't6',
      't7',
      't8',
    ])
  })
  it('returns empty for a non-array', () => {
    expect(normalizeTags('filter')).toEqual([])
    expect(normalizeTags(undefined)).toEqual([])
  })
})

describe('snippet import (merge by name)', () => {
  const current: Snippet[] = [{ label: 'keep', insert: 'x' }]
  it('accepts a bare array; counts add/update/skip', () => {
    const res = importSnippets(
      JSON.stringify([
        { label: 'keep', insert: 'x*2' },
        { label: 'fresh', insert: 'q', tags: ['harmonic'] },
        { label: '1bad', insert: 'x' },
      ]),
      current,
    )
    expect(res.ok).toBe(true)
    expect({ added: res.added, updated: res.updated, skipped: res.skipped }).toEqual({
      added: 1,
      updated: 1,
      skipped: 1,
    })
    expect(res.snippets.find((s) => s.label === 'keep')?.insert).toBe('x*2')
    expect(res.snippets.find((s) => s.label === 'fresh')?.tags).toEqual(['harmonic'])
  })
  it('accepts a {snippets:[...]} envelope', () => {
    const res = importSnippets(JSON.stringify({ snippets: [{ label: 'e', insert: 'x' }] }), [])
    expect(res.ok).toBe(true)
    expect(res.added).toBe(1)
  })
  it('reports malformed JSON and non-array payloads', () => {
    expect(importSnippets('nope', current).ok).toBe(false)
    expect(importSnippets(JSON.stringify({ foo: 1 }), current).ok).toBe(false)
  })
})

describe('snippet export', () => {
  it('wraps in the format envelope at version 2', () => {
    const json = JSON.parse(exportSnippetsJson([{ label: 'a', insert: 'x', tags: ['osc'] }]))
    expect(json.format).toBe('formula-lab.snippets')
    expect(json.version).toBe(2)
    expect(json.snippets[0]).toEqual({ label: 'a', insert: 'x', tags: ['osc'] })
  })
  it('round-trips a v1 file, dropping category', () => {
    const v1 = JSON.stringify({
      format: 'formula-lab.snippets',
      version: 1,
      snippets: [{ label: 'a', category: 'basic', insert: 'x', sel: [1, 2] }],
    })
    const once = importSnippets(v1, []).snippets
    expect(once).toEqual([{ label: 'a', insert: 'x' }])
    expect(importSnippets(exportSnippetsJson(once), []).snippets).toEqual(once)
  })
})

describe('default snippets', () => {
  it('compile in the space their own text names', () => {
    for (const s of DEFAULT_SNIPPETS) {
      const space = getFormulaSpace(s.insert) ?? 'spectrum'
      expect(() => compile(s.insert, { space }), s.label).not.toThrow()
    }
  })
  it('carry only tags that survive normalization', () => {
    for (const s of DEFAULT_SNIPPETS) {
      expect(normalizeTags(s.tags), s.label).toEqual(s.tags)
    }
  })
  it('have unique labels', () => {
    expect(new Set(DEFAULT_SNIPPETS.map((s) => s.label)).size).toBe(DEFAULT_SNIPPETS.length)
  })
})
