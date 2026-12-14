<script lang="ts">
  import type { Component } from 'svelte'
  import { Button } from '$lib/components/ui/button'
  import { cn } from '$lib/utils'

  // The icon says what kind of file; the extension tag says which format.
  let {
    ext,
    icon,
    name,
    onclick,
    class: className,
    ...rest
  }: { ext: string; icon: Component; name: string; onclick: () => void; class?: string; [key: string]: unknown } = $props()
  const Icon = $derived(icon)
</script>

<Button
  {...rest}
  aria-label={name}
  title="Export"
  {onclick}
  class={cn(
    'h-(--ctl-h) gap-[0.45em] rounded-lg border border-(--filled-line) bg-(--secondary) px-[0.9em] text-(length:--text-control) font-semibold text-secondary-foreground hover:border-(--vio) hover:bg-(--secondary) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--pink)',
    className,
  )}
  ><Icon /><span class="font-(family-name:--mono) text-(length:--text-tag) font-medium text-secondary-foreground opacity-70">.{ext}</span></Button
>
