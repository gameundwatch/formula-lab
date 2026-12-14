<script lang="ts">
  import PlayIcon from '@lucide/svelte/icons/play'
  import StopIcon from '@lucide/svelte/icons/square'
  import { Button } from '$lib/components/ui/button'
  import { cn } from '$lib/utils'

  let {
    isPlaying,
    onclick,
    class: className,
    ...rest
  }: { isPlaying: boolean; onclick: () => void; class?: string; [key: string]: unknown } = $props()

  const name = $derived(isPlaying ? 'Stop' : 'Play')
</script>

<Button
  {...rest}
  aria-label={name}
  title={name}
  {onclick}
  class={cn(
    'size-[52px] rounded-full border-none bg-(image:--accent-grad) p-0 text-[18px] text-white hover:brightness-115 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--pink)',
    className,
  )}
  >{#if isPlaying}<StopIcon class="size-[18px] fill-current" />{:else}<PlayIcon class="size-[18px] fill-current" />{/if}</Button
>
