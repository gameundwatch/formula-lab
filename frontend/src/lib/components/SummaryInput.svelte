<script lang="ts">
  import { app } from '$lib/state.svelte'
  import { highlightCode } from '$lib/logic/format'
  import { numberScrub } from '$lib/render/number-scrub'
  import { Autocomplete } from '$lib/render/autocomplete.svelte'
  import AcPopup from './AcPopup.svelte'

  const {
    value,
    placeholder = '',
    vars,
    oninput,
    onfocusselect,
  }: {
    value: string
    placeholder?: string
    vars: Set<string>
    oninput: (v: string) => void
    onfocusselect: () => void
  } = $props()

  let ta: HTMLTextAreaElement
  const ac = new Autocomplete()

  const codeHtml = $derived(
    value.trim() ? highlightCode(value) : `<span class="placeholder">${placeholder}</span>`,
  )

  function commit() {
    oninput(ta.value)
  }

  function onInputEvent() {
    commit()
    ac.refresh(ta, app.snippets, vars)
  }

  function onKeydown(e: KeyboardEvent) {
    if (ac.handleKeydown(e, ta, commit)) return
    // one-line input: Enter just commits (no newline)
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      commit()
      ta.blur()
    }
  }
</script>

<div class="summary-input">
  <pre
    class="summary-code"
    use:numberScrub={{ getText: () => value, setText: (s) => oninput(s) }}
  >{@html codeHtml}</pre>
  <textarea
    bind:this={ta}
    class="summary-ta"
    spellcheck="false"
    autocomplete="off"
    wrap="off"
    rows="1"
    {placeholder}
    {value}
    oninput={onInputEvent}
    onkeydown={onKeydown}
    onfocus={onfocusselect}
    onblur={() => setTimeout(() => ac.close(), 120)}
  ></textarea>
</div>

<AcPopup {ac} oncommit={(idx) => ac.commit(ta, ac.items[idx], commit)} />
