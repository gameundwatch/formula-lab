<script lang="ts">
  import { Toggle } from '$lib/components/ui/toggle'
  import { cn } from '$lib/utils'

  // One pitch class of the chord legend; its colour comes from the pitch's hue.
  let {
    name,
    hue,
    pressed,
    onPressedChange,
    class: className,
    ...rest
  }: {
    name: string
    hue: number
    pressed: boolean
    onPressedChange: (pressed: boolean) => void
    class?: string
    [key: string]: unknown
  } = $props()

  const style = $derived(
    pressed
      ? `background:hsl(${hue} var(--chord-key-on));color:var(--inset);box-shadow:0 0 0 1px hsl(${hue} var(--chord-key-ring))`
      : `background:hsl(${hue} var(--chord-key-off));color:var(--dim);box-shadow:none`,
  )
</script>

<Toggle
  {...rest}
  {pressed}
  {onPressedChange}
  title={name}
  {style}
  class={cn(
    'h-[2.2em] w-[2.8em] min-w-0 cursor-pointer rounded-sm border-none p-0 font-(family-name:--mono) text-(length:--text-caption) font-semibold transition-[transform,box-shadow,background] duration-150 hover:-translate-y-px',
    className,
  )}>{name}</Toggle
>
