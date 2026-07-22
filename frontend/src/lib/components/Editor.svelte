<script lang="ts">
  import { app } from '$lib/state.svelte'
  import { formatFormula, highlightCode, unformatFormula } from '$lib/logic/format'
  import { numberScrub } from '$lib/render/number-scrub'

  const src = $derived(app.activeSrc)
  const html = $derived(highlightCode(src)) // escapes <>& internally — safe for {@html}

  const targetLabel = $derived(app.editTarget.kind === 'base' ? 'Base' : `Stage ${app.editTarget.i + 1}`)

  function onInput(e: Event) {
    app.setActiveSrc((e.currentTarget as HTMLTextAreaElement).value)
  }

  function onKeydown(e: KeyboardEvent) {
    const ta = e.currentTarget as HTMLTextAreaElement
    // Shift+Alt+F : pretty-print the formula
    if (e.key.toLowerCase() === 'f' && e.altKey && e.shiftKey) {
      e.preventDefault()
      app.setActiveSrc(formatFormula(unformatFormula(ta.value)))
      return
    }
    // Tab : insert two spaces (indent) instead of moving focus
    if (e.key === 'Tab') {
      e.preventDefault()
      const s = ta.selectionStart
      const en = ta.selectionEnd
      const next = ta.value.slice(0, s) + '  ' + ta.value.slice(en)
      app.setActiveSrc(next)
      queueMicrotask(() => {
        ta.selectionStart = ta.selectionEnd = s + 2
      })
    }
  }
</script>

<div class="switch-bar">
  <span class="section-title">Editor</span>
  <span class="edit-target" id="editTarget">{targetLabel}</span>
  <span class="ms-hint" style="opacity:.7;margin-left:auto"><kbd>Shift+Alt+F</kbd> 整形 · <kbd>Tab</kbd> インデント</span>
</div>
<div class="ftarea">
  <pre
    class="fhi"
    aria-hidden="true"
    use:numberScrub={{ getText: () => app.activeSrc, setText: (s) => app.setActiveSrc(s) }}
  >{@html html || '&nbsp;'}</pre>
  <textarea spellcheck="false" autocomplete="off" value={src} oninput={onInput} onkeydown={onKeydown}></textarea>
</div>
