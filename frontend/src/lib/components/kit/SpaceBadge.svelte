<script lang="ts">
  import { Badge } from '$lib/components/ui/badge'
  import { cn } from '$lib/utils'
  import type { FormulaSpace } from '$lib/types'

  // A stage's badge cycles its space on click; the Base badge only shows it.
  let {
    space,
    label,
    onclick,
    class: className,
  }: { space: FormulaSpace; label: string; onclick?: (e: MouseEvent) => void; class?: string } = $props()

  const SPACE_CLASS: Record<FormulaSpace, string> = {
    wave: 'bg-[#12301f] text-(--sp-wave) border-[#2f7d4f]',
    spectrum: 'bg-[#331c10] text-(--sp-spectrum) border-[#8a4a22]',
    phase: 'bg-[#2a1f38] text-(--sp-phase) border-[#7c5cff]',
  }
  const base =
    'h-auto min-w-12 flex-none rounded-[6px] border px-2 py-1 font-(family-name:--mono) text-[9.5px] font-bold tracking-[0.05em] whitespace-nowrap'
</script>

{#if onclick}
  <button
    type="button"
    class={cn(base, 'inline-flex cursor-pointer items-center justify-center transition-[filter] duration-[120ms] hover:brightness-130', SPACE_CLASS[space], className)}
    {onclick}>{label}</button
  >
{:else}
  <Badge variant="outline" class={cn(base, SPACE_CLASS[space], className)}>{label}</Badge>
{/if}
