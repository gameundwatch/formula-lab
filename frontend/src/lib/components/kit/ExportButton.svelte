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
    'h-(--ctl-h) gap-1.5 rounded-[10px] border border-(--line) bg-(--panel2) px-3 text-[13.5px] font-semibold text-white hover:border-(--vio) hover:bg-(--panel2) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--pink)',
    className,
  )}
  ><Icon /><span class="font-(family-name:--mono) text-[11.5px] font-medium text-(--dim)">.{ext}</span></Button
>
