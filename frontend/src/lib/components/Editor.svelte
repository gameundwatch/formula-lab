<script lang="ts">
  // One formula input, in both of its shapes. Collapsed it is the row's single
  // line (the canonical formula); open it is the full editor — gutter, indent
  // guides, bracket match, auto-indent. It is the SAME textarea either way, so
  // focus and the caret survive the transition (ADR-0003).
  import { tick, untrack } from 'svelte'
  import { app } from '$lib/state.svelte'
  import {
    addIndentGuides,
    findMatchParen,
    formatFormula,
    highlightCode,
    remapCaret,
    unformatFormula,
  } from '$lib/logic/format'
  import { numberScrub } from '$lib/render/number-scrub'
  import { Autocomplete } from '$lib/render/autocomplete.svelte'
  import AcPopup from './AcPopup.svelte'

  const {
    value,
    vars,
    isOpen,
    placeholder = '',
    oninput,
    onopen,
  }: {
    value: string
    vars: Set<string>
    isOpen: boolean
    placeholder?: string
    oninput: (v: string) => void
    onopen: () => void
  } = $props()

  let ta: HTMLTextAreaElement
  let caret = $state(0)
  let focused = $state(false)
  const ac = new Autocomplete()

  const LINE_HEIGHT_PX = 20.15
  const PAD_TOP_PX = 10
  const INDENT = '  '

  // Local view of the formula. The model stays canonical (one line); an open row
  // formats for display and commits the unformatted form. Re-seed only when the
  // model changes from OUTSIDE (preset load, another row's edit) or when the row
  // opens/closes — never from our own commits.
  let text = $state(untrack(() => (isOpen ? formatFormula(value) : value)))
  let openShape = untrack(() => isOpen)
  $effect(() => {
    if (isOpen !== openShape) {
      const from = text
      const to = isOpen ? formatFormula(unformatFormula(from)) : unformatFormula(from)
      const c = remapCaret(from, to, ta.selectionStart)
      openShape = isOpen
      text = to
      void tick().then(() => {
        ta.setSelectionRange(c, c)
        caret = c
      })
    } else if (unformatFormula(text) !== unformatFormula(value)) {
      text = isOpen ? formatFormula(value) : value
    }
  })

  const lineCount = $derived(text.split('\n').length)
  const gutterText = $derived(Array.from({ length: lineCount }, (_, i) => i + 1).join('\n'))
  const activeRow = $derived(text.slice(0, caret).split('\n').length - 1)
  const activeTop = $derived(PAD_TOP_PX + activeRow * LINE_HEIGHT_PX)

  // bracket-match marks at the caret (only for a collapsed selection)
  const marks = $derived.by(() => {
    const v = text
    const c = caret
    let idx = -1
    if (c > 0 && (v[c - 1] === '(' || v[c - 1] === ')')) idx = c - 1
    else if (v[c] === '(' || v[c] === ')') idx = c
    if (idx < 0) return undefined
    const m = findMatchParen(v, idx)
    return m < 0 ? undefined : new Set([idx, m])
  })
  // escapes <>& — safe
  const preHtml = $derived.by(() => {
    if (!isOpen) {
      return text.trim() ? highlightCode(text) : `<span class="placeholder">${placeholder}</span>`
    }
    return addIndentGuides(highlightCode(text, marks)) + (text.endsWith('\n') ? ' ' : '')
  })

  function syncCaret() {
    caret = ta.selectionStart
  }
  function commit() {
    text = ta.value
    oninput(isOpen ? unformatFormula(text) : text)
    syncCaret()
  }
  function onAcCommit() {
    commit()
  }
  function edInsert(s: string) {
    const from = ta.selectionStart
    const to = ta.selectionEnd
    ta.value = ta.value.slice(0, from) + s + ta.value.slice(to)
    const c = from + s.length
    ta.setSelectionRange(c, c)
    commit()
  }
  function edDeleteRange(from: number, to: number) {
    ta.value = ta.value.slice(0, from) + ta.value.slice(to)
    ta.setSelectionRange(from, from)
    commit()
  }
  function edReplaceAll(s: string) {
    ta.value = s
    ta.setSelectionRange(s.length, s.length)
    commit()
  }
  function setValueCaret(value: string, pos: number) {
    ta.value = value
    ta.setSelectionRange(pos, pos)
    commit()
  }

  function onInput() {
    commit()
    ac.refresh(ta, app.snippets, vars)
  }

  // A pointer press places the caret itself, so opening waits for the click —
  // by then selectionStart is the character the user aimed at. Focus arriving
  // any other way (keyboard, programmatic) opens straight away.
  let byPointer = false
  function onPointerDown() {
    byPointer = true
  }
  function onFocus() {
    focused = true
    syncCaret()
    if (!isOpen && !byPointer) onopen()
  }
  function onClick() {
    syncCaret()
    if (!isOpen) onopen()
    byPointer = false
  }
  function onBlur() {
    focused = false
    byPointer = false
    setTimeout(() => ac.close(), 120)
  }

  /** Tab / Shift+Tab, VSCode-style: line-wise over the selection, selection kept. */
  function reindent(out: boolean) {
    const v = ta.value
    const s = ta.selectionStart
    const e = ta.selectionEnd
    if (!out && s === e) {
      edInsert(INDENT)
      return
    }
    const from = v.lastIndexOf('\n', s - 1) + 1
    const nl = v.indexOf('\n', e)
    const to = nl < 0 ? v.length : nl
    let head = 0
    let total = 0
    const lines = v
      .slice(from, to)
      .split('\n')
      .map((ln, i) => {
        const d = out ? -(/^ {1,2}/.exec(ln)?.[0].length ?? 0) : INDENT.length
        if (i === 0) head = d
        total += d
        return d < 0 ? ln.slice(-d) : INDENT + ln
      })
    ta.value = v.slice(0, from) + lines.join('\n') + v.slice(to)
    ta.setSelectionRange(Math.max(from, s + head), Math.max(from, e + total))
    commit()
  }

  function onKeydown(e: KeyboardEvent) {
    if (ac.handleKeydown(e, ta, onAcCommit)) return

    // Esc: leave the field (the row stays open — see ADR-0003)
    if (e.key === 'Escape') {
      e.preventDefault()
      ta.blur()
      return
    }
    // Shift+Alt+F: format on demand (e.code — macOS composes Option+F into 'Ï')
    if (e.altKey && e.shiftKey && e.code === 'KeyF') {
      e.preventDefault()
      edReplaceAll(formatFormula(unformatFormula(ta.value)))
      return
    }
    // Tab / Shift+Tab: indent / outdent
    if (e.key === 'Tab') {
      e.preventDefault()
      reindent(e.shiftKey)
      return
    }
    // Enter: auto-indent / brace expansion
    if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey && !e.metaKey) {
      e.preventDefault()
      const v = ta.value
      const s = ta.selectionStart
      const lineStart = v.lastIndexOf('\n', s - 1) + 1
      const lineEnd = v.indexOf('\n', s)
      const le = lineEnd < 0 ? v.length : lineEnd
      const indent = (/^[ ]*/.exec(v.slice(lineStart)) as RegExpExecArray)[0]
      const prevCh = v
        .slice(0, s)
        .replace(/[ ]+$/, '')
        .slice(-1)
      const nextCh = v[ta.selectionEnd]
      const outdent = indent.length >= 2 ? indent.slice(0, -2) : ''
      const enclosingParenOnLine = (): [number, number] | null => {
        let d = 0
        for (let i = s - 1; i >= lineStart; i--) {
          const ch = v[i]
          if (ch === ')') d++
          else if (ch === '(') {
            if (d === 0) {
              let dd = 1
              for (let j = s; j < le; j++) {
                const c = v[j]
                if (c === '(') dd++
                else if (c === ')') {
                  dd--
                  if (dd === 0) return [i, j]
                }
              }
              return null
            }
            d--
          }
        }
        return null
      }
      if (prevCh === '(' && nextCh === ')') {
        edInsert('\n' + indent + '  \n' + indent)
        setValueCaret(ta.value, s + 1 + indent.length + 2)
        return
      }
      const pair = enclosingParenOnLine()
      if (pair) {
        const [openIdx, closeIdx] = pair
        const before = v.slice(0, openIdx + 1)
        const leftInner = v.slice(openIdx + 1, s)
        const rightInner = v.slice(s, closeIdx)
        const rest = v.slice(closeIdx)
        const innerPad = indent + '  '
        let inserted: string
        let caretPos: number
        if (leftInner.length === 0 && rightInner.length === 0) {
          inserted = '\n' + innerPad + '\n' + indent
          caretPos = before.length + 1 + innerPad.length
        } else if (leftInner.length === 0) {
          inserted = '\n' + innerPad + rightInner + '\n' + indent
          caretPos = before.length + 1 + innerPad.length
        } else if (rightInner.length === 0) {
          inserted = '\n' + innerPad + leftInner + '\n' + indent
          caretPos = before.length + 1 + innerPad.length + leftInner.length
        } else {
          inserted = '\n' + innerPad + leftInner + '\n' + innerPad + rightInner + '\n' + indent
          caretPos = before.length + 1 + innerPad.length + leftInner.length
        }
        setValueCaret(before + inserted + rest, caretPos)
      } else if (prevCh === '(') {
        edInsert('\n' + indent + '  ')
      } else if (nextCh === ')') {
        edInsert('\n' + outdent)
      } else {
        edInsert('\n' + indent)
      }
      return
    }
    // Backspace between an empty pair deletes both
    if (e.key === 'Backspace' && ta.selectionStart === ta.selectionEnd) {
      const s = ta.selectionStart
      if (s > 0 && ta.value[s - 1] === '(' && ta.value[s] === ')') {
        e.preventDefault()
        edDeleteRange(s - 1, s + 1)
        return
      }
    }
    // typing '(' with a selection wraps it
    if (e.key === '(' && ta.selectionStart !== ta.selectionEnd) {
      e.preventDefault()
      const s = ta.selectionStart
      const sel = ta.value.slice(s, ta.selectionEnd)
      ta.value = ta.value.slice(0, s) + '(' + sel + ')' + ta.value.slice(ta.selectionEnd)
      ta.setSelectionRange(s + 1, s + 1 + sel.length)
      commit()
    }
  }
</script>

<div class="fx-field" class:open={isOpen}>
  <div class="struct-editor">
    {#if isOpen}<div class="struct-gutter">{gutterText}</div>{/if}
    <div class="struct-inner">
      {#if isOpen}
        <div
          class="struct-active-line"
          style="top:{activeTop}px;height:{LINE_HEIGHT_PX}px;display:{focused ? 'block' : 'none'}"
        ></div>
      {/if}
      <pre
        class="struct-pre"
        aria-hidden="true"
        use:numberScrub={{
          getText: () => text,
          setText: (s) => {
            text = s
            oninput(isOpen ? unformatFormula(s) : s)
          },
        }}
      >{@html preHtml}</pre>
      <textarea
        bind:this={ta}
        class="struct-ta"
        spellcheck="false"
        autocomplete="off"
        wrap="off"
        rows={lineCount}
        {placeholder}
        value={text}
        oninput={onInput}
        onkeydown={onKeydown}
        onkeyup={syncCaret}
        onpointerdown={onPointerDown}
        onclick={onClick}
        onfocus={onFocus}
        onblur={onBlur}
      ></textarea>
    </div>
  </div>
  {#if isOpen}
    <div class="fx-hints">
      <span><kbd>Shift+Alt+F</kbd> 整形</span>
      <span><kbd>Tab</kbd>/<kbd>Shift+Tab</kbd> インデント</span>
      <span><kbd>(</kbd> 選択を囲む</span>
      <span><kbd>Alt</kbd>+ドラッグ 数値調整</span>
      <span><kbd>Esc</kbd> 抜ける</span>
    </div>
  {/if}
</div>

<AcPopup {ac} oncommit={(idx) => ac.commit(ta, ac.items[idx], onAcCommit)} />
