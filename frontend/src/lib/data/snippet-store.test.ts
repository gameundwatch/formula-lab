import { describe, expect, it } from 'vitest'
import type { Snippet } from '$lib/types'
import { exportSnippetsJson, importSnippets, normalizeImportedSnippet } from './snippet-store'

describe('snippet normalize', () => {
  it('accepts a valid entry, coercing category fallback', () => {
    expect(normalizeImportedSnippet({ label: 'foo', category: 'bogus', insert: 'q*2' })).toEqual({
      label: 'foo',
      category: 'spectrum', // fallback
      insert: 'q*2',
    })
  })
  it('keeps sel/caret when valid', () => {
    expect(
      normalizeImportedSnippet({
        label: 'bar',
        category: 'basic',
        insert: 'x',
        sel: [1, 2],
        caret: 3,
      }),
    ).toEqual({
      label: 'bar',
      category: 'basic',
      insert: 'x',
      sel: [1, 2],
      caret: 3,
    })
  })
  it('rejects non-identifier labels and empty inserts', () => {
    expect(normalizeImportedSnippet({ label: '9bad', category: 'basic', insert: 'x' })).toBeNull()
    expect(normalizeImportedSnippet({ label: 'ok', category: 'basic', insert: '   ' })).toBeNull()
    expect(normalizeImportedSnippet(null)).toBeNull()
  })
})

describe('snippet import (merge by name)', () => {
  const current: Snippet[] = [{ label: 'keep', category: 'basic', insert: 'x' }]
  it('accepts a bare array; counts add/update/skip', () => {
    const res = importSnippets(
      JSON.stringify([
        { label: 'keep', category: 'basic', insert: 'x*2' }, // update
        { label: 'fresh', category: 'spectrum', insert: 'q' }, // add
        { label: '1bad', category: 'basic', insert: 'x' }, // skip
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
    expect(res.snippets.some((s) => s.label === 'fresh')).toBe(true)
  })
  it('accepts a {snippets:[...]} envelope', () => {
    const res = importSnippets(
      JSON.stringify({ snippets: [{ label: 'e', category: 'basic', insert: 'x' }] }),
      [],
    )
    expect(res.ok).toBe(true)
    expect(res.added).toBe(1)
  })
  it('reports malformed JSON and non-array payloads', () => {
    expect(importSnippets('nope', current).ok).toBe(false)
    expect(importSnippets(JSON.stringify({ foo: 1 }), current).ok).toBe(false)
  })
})

describe('snippet export', () => {
  it('wraps in the format envelope', () => {
    const json = JSON.parse(
      exportSnippetsJson([{ label: 'a', category: 'basic', insert: 'x', sel: [1, 2] }]),
    )
    expect(json.format).toBe('formula-lab.snippets')
    expect(json.version).toBe(1)
    expect(json.snippets[0]).toEqual({ label: 'a', category: 'basic', insert: 'x', sel: [1, 2] })
  })
})
