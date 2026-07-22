<script lang="ts">
  import { app } from '$lib/state.svelte'
  import { formatFormula, highlightCode, unformatFormula } from '$lib/logic/format'
  import { allCompletions, type Completion } from '$lib/logic/completion'
  import { numberScrub } from '$lib/render/number-scrub'
  import { caretCoords } from '$lib/render/caret'

  let ta: HTMLTextAreaElement

  const src = $derived(app.activeSrc)
  const html = $derived(highlightCode(src)) // escapes <>& internally — safe for {@html}
  const targetLabel = $derived(app.editTarget.kind === 'base' ? 'Base' : `Stage ${app.editTarget.i + 1}`)

  // ---- autocomplete ----
  let acOpen = $state(false)
  let acItems = $state<Completion[]>([])
  let acIndex = $state(0)
  let acWord = ''
  let acLeft = $state(0)
  let acTop = $state(0)

  const WORD_RE = /[A-Za-z_][A-Za-z0-9_]*$/

  function refreshAc() {
    const caret = ta.selectionStart
    const word = (ta.value.slice(0, caret).match(WORD_RE) || [''])[0]
    if (!word) {
      acOpen = false
      return
    }
    const lw = word.toLowerCase()
    const items = allCompletions(app.snippets)
      .filter((c) => c.label.toLowerCase().startsWith(lw))
      .slice(0, 10)
    if (!items.length) {
      acOpen = false
      return
    }
    acItems = items
    acIndex = 0
    acWord = word
    const rect = ta.getBoundingClientRect()
    const c = caretCoords(ta)
    acLeft = rect.left + c.left
    acTop = rect.top + c.top + c.height
    acOpen = true
  }

  function commit(item: Completion) {
    const caret = ta.selectionStart
    const before = ta.value.slice(0, caret - acWord.length)
    const after = ta.value.slice(caret)
    const base = before.length
    app.setActiveSrc(before + item.insert + after)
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
    queueMicrotask(() => {
      ta.focus()
      ta.selectionStart = selStart
      ta.selectionEnd = selEnd
    })
  }

  function onInput(e: Event) {
    app.setActiveSrc((e.currentTarget as HTMLTextAreaElement).value)
    refreshAc()
  }

  function onKeydown(e: KeyboardEvent) {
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
        commit(acItems[acIndex])
        return
      }
      if (e.key === 'Escape') {
        e.preventDefault()
        acOpen = false
        return
      }
    }
    const el = e.currentTarget as HTMLTextAreaElement
    if (e.key.toLowerCase() === 'f' && e.altKey && e.shiftKey) {
      e.preventDefault()
      app.setActiveSrc(formatFormula(unformatFormula(el.value)))
      return
    }
    if (e.key === 'Tab') {
      e.preventDefault()
      const s = el.selectionStart
      const en = el.selectionEnd
      app.setActiveSrc(el.value.slice(0, s) + '  ' + el.value.slice(en))
      queueMicrotask(() => {
        el.selectionStart = el.selectionEnd = s + 2
      })
    }
  }
</script>

<div class="switch-bar">
  <span class="section-title">Editor</span>
  <span class="edit-target" id="editTarget">{targetLabel}</span>
  <span class="ms-hint" style="opacity:.7;margin-left:auto"><kbd>Shift+Alt+F</kbd> 整形 · <kbd>Tab</kbd> インデント · <kbd>Alt</kbd>+ドラッグ 数値調整</span>
</div>
<div class="ftarea">
  <pre
    class="fhi"
    aria-hidden="true"
    use:numberScrub={{ getText: () => app.activeSrc, setText: (s) => app.setActiveSrc(s) }}
  >{@html html || '&nbsp;'}</pre>
  <textarea
    bind:this={ta}
    spellcheck="false"
    autocomplete="off"
    value={src}
    oninput={onInput}
    onkeydown={onKeydown}
    onblur={() => setTimeout(() => (acOpen = false), 120)}
  ></textarea>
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
          commit(item)
        }}
      >
        <span class="ac-name">{item.label}</span>
        <span class="ac-kind {item.kind}">{item.kind}</span>
        <span class="ac-desc">{item.desc}</span>
      </li>
    {/each}
  </ul>
{/if}
