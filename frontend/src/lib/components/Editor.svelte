<script lang="ts">
  import { app } from '$lib/state.svelte'
  import { addIndentGuides, findMatchParen, formatFormula, highlightCode, unformatFormula } from '$lib/logic/format'
  import { allCompletions, type Completion } from '$lib/logic/completion'
  import { numberScrub } from '$lib/render/number-scrub'
  import { caretCoords } from '$lib/render/caret'

  let ta: HTMLTextAreaElement
  let caret = $state(0)
  let focused = $state(false)

  const LINE_HEIGHT_PX = 20.15
  const PAD_TOP_PX = 10

  const src = $derived(app.activeSrc)
  const targetLabel = $derived(app.editTarget.kind === 'base' ? 'Base' : `Stage ${app.editTarget.i + 1}`)

  // struct-editor chrome
  const lineCount = $derived(src.split('\n').length)
  const gutterText = $derived(Array.from({ length: lineCount }, (_, i) => i + 1).join('\n'))
  const activeRow = $derived(src.slice(0, caret).split('\n').length - 1)
  const activeTop = $derived(PAD_TOP_PX + activeRow * LINE_HEIGHT_PX)

  // bracket-match marks at the caret (only for a collapsed selection)
  const marks = $derived.by(() => {
    const v = app.activeSrc
    const c = caret
    let idx = -1
    if (c > 0 && (v[c - 1] === '(' || v[c - 1] === ')')) idx = c - 1
    else if (v[c] === '(' || v[c] === ')') idx = c
    if (idx < 0) return undefined
    const m = findMatchParen(v, idx)
    return m < 0 ? undefined : new Set([idx, m])
  })
  // trailing space keeps the last blank line visible (origin behaviour)
  const preHtml = $derived(addIndentGuides(highlightCode(src, marks)) + (src.endsWith('\n') ? ' ' : '')) // escapes <>& — safe

  // ---- textarea edit helpers (manipulate value + selection, then sync state) ----
  function syncCaret() {
    caret = ta.selectionStart
  }
  function commit() {
    app.setActiveSrc(ta.value)
    syncCaret()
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

  // ---- autocomplete ----
  let acOpen = $state(false)
  let acItems = $state<Completion[]>([])
  let acIndex = $state(0)
  let acWord = ''
  let acLeft = $state(0)
  let acTop = $state(0)
  const WORD_RE = /[A-Za-z_][A-Za-z0-9_]*$/

  function refreshAc() {
    const c = ta.selectionStart
    const word = (ta.value.slice(0, c).match(WORD_RE) || [''])[0]
    if (!word) {
      acOpen = false
      return
    }
    const lw = word.toLowerCase()
    const items = allCompletions(app.snippets)
      .filter((x) => x.label.toLowerCase().startsWith(lw))
      .slice(0, 10)
    if (!items.length) {
      acOpen = false
      return
    }
    acItems = items
    acIndex = 0
    acWord = word
    const rect = ta.getBoundingClientRect()
    const cc = caretCoords(ta)
    acLeft = rect.left + cc.left
    acTop = rect.top + cc.top + cc.height
    acOpen = true
  }

  function commitCompletion(item: Completion) {
    const c = ta.selectionStart
    const before = ta.value.slice(0, c - acWord.length)
    const after = ta.value.slice(c)
    const base = before.length
    let selStart: number
    let selEnd: number
    if (item.sel) {
      selStart = base + item.sel[0]
      selEnd = base + item.sel[0] + item.sel[1]
    } else if (item.caret != null) {
      selStart = selEnd = base + item.caret
    } else {
      selStart = selEnd = base + item.insert.length
    }
    acOpen = false
    ta.value = before + item.insert + after
    ta.setSelectionRange(selStart, selEnd)
    app.setActiveSrc(ta.value)
    caret = ta.selectionStart
  }

  function onInput() {
    app.setActiveSrc(ta.value)
    syncCaret()
    refreshAc()
  }

  function onKeydown(e: KeyboardEvent) {
    // --- autocomplete navigation ---
    if (acOpen) {
      if (e.key === 'ArrowDown') {
        e.preventDefault()
        acIndex = (acIndex + 1) % acItems.length
        return
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault()
        acIndex = (acIndex - 1 + acItems.length) % acItems.length
        return
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault()
        commitCompletion(acItems[acIndex])
        return
      }
      if (e.key === 'Escape') {
        e.preventDefault()
        acOpen = false
        return
      }
    }

    // --- Shift+Alt+F: format on demand ---
    if (e.altKey && e.shiftKey && (e.key === 'F' || e.key === 'f')) {
      e.preventDefault()
      edReplaceAll(formatFormula(unformatFormula(ta.value)))
      return
    }

    // --- Tab: indent (2 spaces) ---
    if (e.key === 'Tab') {
      e.preventDefault()
      edInsert('  ')
      return
    }

    // --- Enter: auto-indent / brace expansion ---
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
      // innermost '(' on this line whose matching ')' is also on this line and encloses the caret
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
        const pos = s + 1 + indent.length + 2
        setValueCaret(ta.value, pos)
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

    // --- Backspace between an empty pair deletes both ---
    if (e.key === 'Backspace' && ta.selectionStart === ta.selectionEnd) {
      const s = ta.selectionStart
      if (s > 0 && ta.value[s - 1] === '(' && ta.value[s] === ')') {
        e.preventDefault()
        edDeleteRange(s - 1, s + 1)
        return
      }
    }

    // --- typing '(' with a selection wraps it ---
    if (e.key === '(' && ta.selectionStart !== ta.selectionEnd) {
      e.preventDefault()
      const s = ta.selectionStart
      const sel = ta.value.slice(s, ta.selectionEnd)
      ta.value = ta.value.slice(0, s) + '(' + sel + ')' + ta.value.slice(ta.selectionEnd)
      ta.setSelectionRange(s + 1, s + 1 + sel.length) // keep the selection inside
      app.setActiveSrc(ta.value)
      caret = ta.selectionStart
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
        use:numberScrub={{ getText: () => app.activeSrc, setText: (s) => app.setActiveSrc(s) }}
      >{@html preHtml}</pre>
      <textarea
        bind:this={ta}
        class="struct-ta"
        spellcheck="false"
        autocomplete="off"
        wrap="off"
        rows={lineCount}
        value={src}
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
          setTimeout(() => (acOpen = false), 120)
        }}
      ></textarea>
    </div>
  </div>
</div>

{#if acOpen}
  <ul class="ac-pop" role="listbox" aria-label="completions" style="left:{acLeft}px;top:{acTop}px">
    {#each acItems as item, idx (item.label)}
      <li
        class="ac-item"
        class:sel={idx === acIndex}
        role="option"
        aria-selected={idx === acIndex}
        onmousedown={(e) => {
          e.preventDefault()
          commitCompletion(item)
        }}
      >
        <span class="ac-name">{item.label}</span>
        <span class="ac-kind {item.kind}">{item.kind}</span>
        <span class="ac-desc">{item.desc}</span>
      </li>
    {/each}
  </ul>
{/if}
