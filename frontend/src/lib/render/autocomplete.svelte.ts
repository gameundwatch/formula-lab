// Reusable autocomplete controller (shared by the struct Editor and the inline
// summary-row inputs). Filters variable candidates by the target's allowed vars.

import { allCompletions, type Completion } from '$lib/logic/completion'
import type { Snippet } from '$lib/types'
import { caretCoords } from './caret'

const WORD_RE = /[A-Za-z_][A-Za-z0-9_]*$/

export class Autocomplete {
  open = $state(false)
  items = $state<Completion[]>([])
  index = $state(0)
  left = $state(0)
  top = $state(0)
  private word = ''

  /** Recompute candidates for the caret's current word. `vars` (when given)
      hides variables outside the target's set; functions/consts/snips remain. */
  refresh(ta: HTMLTextAreaElement, snippets: Snippet[], vars?: Set<string>): void {
    const c = ta.selectionStart
    const word = (ta.value.slice(0, c).match(WORD_RE) || [''])[0]
    if (!word) {
      this.open = false
      return
    }
    const lw = word.toLowerCase()
    const items = allCompletions(snippets)
      .filter(
        (x) =>
          x.label.toLowerCase().startsWith(lw) && !(vars && x.kind === 'var' && !vars.has(x.label)),
      )
      .slice(0, 10)
    if (!items.length) {
      this.open = false
      return
    }
    this.items = items
    this.index = 0
    this.word = word
    const rect = ta.getBoundingClientRect()
    const cc = caretCoords(ta)
    this.left = rect.left + cc.left
    this.top = rect.top + cc.top + cc.height
    this.open = true
  }

  /** Handle a keydown while the popup is open. Returns true if it was consumed. */
  handleKeydown(e: KeyboardEvent, ta: HTMLTextAreaElement, onCommit: () => void): boolean {
    if (!this.open) return false
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      this.index = (this.index + 1) % this.items.length
      return true
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault()
      this.index = (this.index - 1 + this.items.length) % this.items.length
      return true
    }
    if (e.key === 'Enter' || e.key === 'Tab') {
      e.preventDefault()
      this.commit(ta, this.items[this.index], onCommit)
      return true
    }
    if (e.key === 'Escape') {
      e.preventDefault()
      this.open = false
      return true
    }
    return false
  }

  commit(ta: HTMLTextAreaElement, item: Completion, onCommit: () => void): void {
    const c = ta.selectionStart
    const before = ta.value.slice(0, c - this.word.length)
    const after = ta.value.slice(c)
    const base = before.length
    let s: number
    let en: number
    if (item.sel) {
      s = base + item.sel[0]
      en = base + item.sel[0] + item.sel[1]
    } else if (item.caret != null) {
      s = en = base + item.caret
    } else {
      s = en = base + item.insert.length
    }
    this.open = false
    ta.value = before + item.insert + after
    ta.setSelectionRange(s, en)
    onCommit()
  }

  close(): void {
    this.open = false
  }
}
