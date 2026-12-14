<script lang="ts">
  import { Badge } from '$lib/components/ui/badge'
  import { Toggle } from '$lib/components/ui/toggle'
  import { cn } from '$lib/utils'

  // With `onPressedChange` the chip toggles; without it, it only shows a tag that is on.
  let {
    label,
    pressed = false,
    onPressedChange,
    class: className,
  }: { label: string; pressed?: boolean; onPressedChange?: (pressed: boolean) => void; class?: string } = $props()

  const base =
    'h-auto min-w-0 rounded-full border px-[0.9em] py-[0.27em] font-(family-name:--mono) text-(length:--text-chip) font-normal'
  const off = 'border-(--line) bg-(--inset) text-(--dim) hover:border-(--vio) hover:bg-(--inset) hover:text-(--vio)'
  const on = 'border-(--filled-line) bg-(--vio) text-primary-foreground aria-pressed:bg-(--vio) data-[state=on]:bg-(--vio)'
</script>

{#if onPressedChange}
  <Toggle {pressed} {onPressedChange} class={cn(base, 'cursor-pointer', pressed ? on : off, className)}>{label}</Toggle>
{:else}
  <Badge class={cn(base, on, className)}>{label}</Badge>
{/if}
