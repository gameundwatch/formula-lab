<script lang="ts">
  import type { Snippet } from 'svelte'
  import { Label } from '$lib/components/ui/label'
  import { cn } from '$lib/utils'

  // `control` is the preview bar's density, `form` the snippet form's. Without an
  // `id` the label names a group of controls rather than one input.
  let {
    label,
    id,
    density = 'control',
    class: className,
    children,
  }: { label: string; id?: string; density?: 'control' | 'form'; class?: string; children: Snippet } = $props()

  const labelClass = $derived(
    cn(
      'block font-normal leading-normal uppercase text-(--faint)',
      density === 'control' ? 'text-[10.5px] tracking-[0.1em]' : 'text-[10px] tracking-[0.08em]',
    ),
  )
</script>

<div class={cn('flex flex-col', density === 'control' ? 'gap-[5px]' : 'gap-1', className)}>
  {#if id}
    <Label for={id} class={labelClass}>{label}</Label>
  {:else}
    <span class={labelClass}>{label}</span>
  {/if}
  {@render children()}
</div>
