<script lang="ts">
  import type { FormulaSpace, OutputMode } from '$lib/types'
  import { cn } from '$lib/utils'

  // How one formula's output is taken (v0.9.0 §6). `out` is the final output: the table
  // that is shown, played and exported; it offers only Clamp and Norm.
  let {
    value,
    space,
    modes = ['raw', 'clamp', 'normalize'],
    onchange,
    class: className,
    ...rest
  }: {
    value: OutputMode
    space: FormulaSpace | 'out'
    modes?: OutputMode[]
    onchange: (mode: OutputMode) => void
    class?: string
    [key: string]: unknown
  } = $props()

  const RANGE: Record<FormulaSpace | 'out', string> = {
    wave: '-1..1',
    spectrum: '0..1',
    phase: '0..1',
    out: '-1..1',
  }
  const ALL: { mode: OutputMode; label: string; title: string }[] = $derived([
    { mode: 'raw', label: 'Raw', title: 'As it is' },
    { mode: 'clamp', label: 'Clamp', title: `Clamp to ${RANGE[space]}, as Serum does` },
    { mode: 'normalize', label: 'Norm', title: 'Scale so the largest value over all frames is 1' },
  ])
  const MODES = $derived(ALL.filter((m) => modes.includes(m.mode)))
</script>

<div
  role="group"
  aria-label="Output"
  class={cn(
    'inline-flex flex-none overflow-hidden rounded-md border border-(--input) text-(length:--text-caption)',
    className,
  )}
  {...rest}
>
  {#each MODES as m (m.mode)}
    <button
      type="button"
      title={m.title}
      aria-pressed={value === m.mode}
      class={cn(
        'px-[0.7em] py-[0.25em] leading-none transition-colors',
        value === m.mode ? 'bg-primary text-primary-foreground' : 'text-(--dim) hover:bg-(--hover) hover:text-(--text)',
      )}
      onclick={(e) => {
        e.stopPropagation()
        onchange(m.mode)
      }}>{m.label}</button
    >
  {/each}
</div>
