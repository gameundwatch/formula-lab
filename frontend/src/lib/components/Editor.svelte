<script lang="ts">
  import { app } from '$lib/state.svelte'
  import { highlightCode } from '$lib/logic/format'

  const src = $derived(app.activeSrc)
  const html = $derived(highlightCode(src)) // escapes <>& internally — safe for {@html}

  const targetLabel = $derived(app.editTarget.kind === 'base' ? 'Base' : `Stage ${app.editTarget.i + 1}`)

  function onInput(e: Event) {
    app.setActiveSrc((e.currentTarget as HTMLTextAreaElement).value)
  }
</script>

<div class="switch-bar">
  <span class="section-title">Editor</span>
  <span class="edit-target" id="editTarget">{targetLabel}</span>
  <span class="ms-hint" style="opacity:.7;margin-left:auto">式を編集すると波形が更新されます</span>
</div>
<div class="ftarea">
  <pre class="fhi" aria-hidden="true">{@html html || '&nbsp;'}</pre>
  <textarea spellcheck="false" autocomplete="off" value={src} oninput={onInput}></textarea>
</div>
