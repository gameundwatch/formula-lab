<script lang="ts">
  import { app } from '$lib/state.svelte'
  import { addIndentGuides, findMatchParen, formatFormula, highlightCode, unformatFormula } from '$lib/logic/format'
  import { numberScrub } from '$lib/render/number-scrub'
  import { Autocomplete } from '$lib/render/autocomplete.svelte'
  import AcPopup from './AcPopup.svelte'

  let ta: HTMLTextAreaElement
  let caret = $state(0)
  let focused = $state(false)
  const ac = new Autocomplete()

  const LINE_HEIGHT_PX = 20.15
  const PAD_TOP_PX = 10

  const targetLabel = $derived(app.editTarget.kind === 'base' ? 'Base' : `Stage ${app.editTarget.i + 1}`)

  // Local FORMATTED view of the formula. The model (app.activeSrc) stays
  // canonical (one-line); the Editor formats for display and commits the
  // unformatted form. Re-seed only when the model changes from OUTSIDE (target
  // switch, summary-row edit, preset load) — never from our own commits.
  let text = $state(formatFormula(app.activeSrc))
  $effect(() => {
    const model = app.activeSrc
    if (unformatFormula(text) !== unformatFormula(model)) text = formatFormula(model)
  })

  // struct-editor chrome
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
  const preHtml = $derived(addIndentGuides(highlightCode(text, marks)) + (text.endsWith('\n') ? ' ' : '')) // escapes <>& — safe

  function syncCaret() {
    caret = ta.selectionStart
  }
  function commit() {
    text = ta.value
    app.setActiveSrc(unformatFormula(text))
    syncCaret()
  }
  function onAcCommit() {
    commit()
  }
  function edInsert(text: string) {
    const s = ta.selectionStart
    const en = ta.selectionEnd
    ta.value = ta.value.slice(0, s) + text + ta.value.slice(en)
    const c = s + text.length
    ta.setSelectionRange(c, c)
    commit()
  }
  function edDeleteRange(from: number, to: number) {
    ta.value = ta.value.slice(0, from) + ta.value.slice(to)
    ta.setSelectionRange(from, from)
    commit()
  }
  function edReplaceAll(text: string) {
    ta.value = text
    ta.setSelectionRange(text.length, text.length)
    commit()
  }
  function setValueCaret(value: string, pos: number) {
    ta.value = value
    ta.setSelectionRange(pos, pos)
    commit()
  }

  function onInput() {
    commit()
    ac.refresh(ta, app.snippets, app.activeVars)
  }

  function onKeydown(e: KeyboardEvent) {
    if (ac.handleKeydown(e, ta, onAcCommit)) return

    // Shift+Alt+F: format on demand
    if (e.altKey && e.shiftKey && (e.key === 'F' || e.key === 'f')) {
      e.preventDefault()
      edReplaceAll(formatFormula(unformatFormula(ta.value)))
      return
    }
    // Tab: indent (2 spaces)
    if (e.key === 'Tab') {
      e.preventDefault()
      edInsert('  ')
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

<div class="switch-bar">
  <span class="section-title">Editor</span>
  <span class="edit-target" id="editTarget">{targetLabel}</span>
  <span class="ms-hint" style="opacity:.7;margin-left:auto"><kbd>Shift+Alt+F</kbd> 整形 · <kbd>Tab</kbd> インデント · <kbd>Enter</kbd> 自動整形 · <kbd>(</kbd> 選択を囲む · <kbd>Alt</kbd>+ドラッグ 数値調整</span>
</div>
<div class="struct-view">
  <div class="struct-editor">
    <div class="struct-gutter">{gutterText}</div>
    <div class="struct-inner">
      <div class="struct-active-line" style="top:{activeTop}px;height:{LINE_HEIGHT_PX}px;display:{focused ? 'block' : 'none'}"></div>
      <pre
        class="struct-pre"
        aria-hidden="true"
        use:numberScrub={{
          getText: () => text,
          setText: (s) => {
            text = s
            app.setActiveSrc(unformatFormula(s))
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
        value={text}
        oninput={onInput}
        onkeydown={onKeydown}
        onkeyup={syncCaret}
        onclick={syncCaret}
        onfocus={() => {
          focused = true
          syncCaret()
        }}
        onblur={() => {
          focused = false
          setTimeout(() => ac.close(), 120)
        }}
      ></textarea>
    </div>
  </div>
</div>

<AcPopup {ac} oncommit={(idx) => ac.commit(ta, ac.items[idx], onAcCommit)} />
