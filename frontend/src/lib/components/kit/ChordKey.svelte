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
      ? `background:hsl(${hue} 90% 60%);color:#0b0a12;box-shadow:0 0 0 1px hsl(${hue} 95% 70%)`
      : `background:hsl(${hue} 18% 22%);color:#7a7593;box-shadow:none`,
  )
</script>

<Toggle
  {...rest}
  {pressed}
  {onPressedChange}
  title={name}
  {style}
  class={cn(
    'h-[22px] w-7 min-w-0 cursor-pointer rounded-[5px] border-none p-0 font-(family-name:--mono) text-[10px] font-semibold transition-[transform,box-shadow,background] duration-150',
    className,
  )}>{name}</Toggle
>
