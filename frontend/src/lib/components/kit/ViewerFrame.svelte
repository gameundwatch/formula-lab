<script lang="ts">
  import type { Snippet } from 'svelte'
  import { untrack } from 'svelte'
  import type { HTMLCanvasAttributes } from 'svelte/elements'
  import XIcon from '@lucide/svelte/icons/x'

  // The frame every viewer sits in: a heading with the viewer's name, then its readout
  // or its controls on the right, then the canvas.
  //
  // `draw` paints the canvas. It runs again when any reactive value it reads changes,
  // and when the canvas itself changes size, so a viewer never listens to the window.
  // A viewer that depends on a value only through the theme must read that value in
  // `draw` (e.g. `void app.themeVersion`).
  //
  // A readout is a one-line summary of what the viewer draws for the current frame
  // (the crest factor, the phase range). A viewer whose picture needs no number to be
  // read leaves it out rather than showing an empty or decorative one.
  let {
    title,
    height,
    canvasId,
    draw,
    readout,
    readoutId,
    controls,
    footer,
    onremove,
    ...canvasAttrs
  }: {
    title: string
    /** The canvas height in CSS pixels; the width follows the frame. */
    height: number
    canvasId: string
    draw: (canvas: HTMLCanvasElement) => void
    readout?: string
    readoutId?: string
    controls?: Snippet
    /** Under the canvas, e.g. the chord legend. */
    footer?: Snippet
    /** Shows a close button in the heading. */
    onremove?: () => void
  } & Omit<HTMLCanvasAttributes, 'id' | 'height' | 'width'> = $props()

  let canvas: HTMLCanvasElement

  $effect(() => {
    draw(canvas)
  })

  $effect(() => {
    const observer = new ResizeObserver(() => untrack(() => draw(canvas)))
    observer.observe(canvas)
    return () => observer.disconnect()
  })
</script>

<div class="viewer">
  <h2 class="viewer-head">
    <span class="viewer-title">{title}</span>
    {#if controls}
      {@render controls()}
    {:else if readoutId}
      <span id={readoutId} class="viewer-readout">{readout ?? ''}</span>
    {/if}
    {#if onremove}
      <button type="button" class="viewer-remove" aria-label="Remove {title}" title="Remove" onclick={onremove}
        ><XIcon /></button
      >
    {/if}
  </h2>
  <canvas bind:this={canvas} id={canvasId} style:height="{height}px" {...canvasAttrs}></canvas>
  {@render footer?.()}
</div>
