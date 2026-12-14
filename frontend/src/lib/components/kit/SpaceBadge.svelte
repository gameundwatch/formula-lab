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

  // Fill and edge are the space's own colour mixed into the inset, so a theme that
  // changes the space colours changes the badge with them.
  const SPACE_CLASS: Record<FormulaSpace, string> = {
    wave: 'bg-[color-mix(in_oklab,var(--sp-wave)_18%,var(--inset))] text-(--sp-wave) border-[color-mix(in_oklab,var(--sp-wave)_45%,var(--inset))]',
    spectrum: 'bg-[color-mix(in_oklab,var(--sp-spectrum)_18%,var(--inset))] text-(--sp-spectrum) border-[color-mix(in_oklab,var(--sp-spectrum)_45%,var(--inset))]',
    phase: 'bg-[color-mix(in_oklab,var(--sp-phase)_18%,var(--inset))] text-(--sp-phase) border-[color-mix(in_oklab,var(--sp-phase)_45%,var(--inset))]',
  }
  const base =
    'h-auto min-w-[5em] flex-none rounded-sm border px-[0.85em] py-[0.4em] font-(family-name:--mono) text-(length:--text-badge) font-bold tracking-[0.05em] whitespace-nowrap'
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
