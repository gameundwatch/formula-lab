<script lang="ts">
  import type { Autocomplete } from '$lib/render/autocomplete.svelte'

  const { ac, oncommit }: { ac: Autocomplete; oncommit: (idx: number) => void } = $props()
</script>

{#if ac.open}
  <ul class="ac-pop" role="listbox" aria-label="completions" style="left:{ac.left}px;top:{ac.top}px">
    {#each ac.items as item, idx (item.label)}
      <li
        class="ac-item"
        class:sel={idx === ac.index}
        role="option"
        aria-selected={idx === ac.index}
        onmousedown={(e) => {
          e.preventDefault()
          oncommit(idx)
        }}
      >
        <span class="ac-kind {item.kind}">{item.kind}</span>
        <span class="ac-name">{item.label}</span>
        <span class="ac-desc">{item.desc}</span>
      </li>
    {/each}
    <li class="ac-hint" role="presentation">Tab/Enter 確定 · Esc 閉じる</li>
  </ul>
{/if}
