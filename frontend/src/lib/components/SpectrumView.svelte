<script lang="ts">
  import { app } from '$lib/state.svelte'
  import { drawSpec } from '$lib/render/draw'
  import * as Select from '$lib/components/ui/select'

  const ZOOMS = [64, 128, 256, 512, 1024]

  let canvas: HTMLCanvasElement

  function redraw() {
    if (!canvas) return
    const wt = app.wavetable
    const mag = wt ? wt.spectra[Math.min(app.pos, wt.spectra.length - 1)] : undefined
    drawSpec(canvas, mag, app.zoom)
  }

  $effect(() => {
    void app.themeVersion // canvas colours come from the theme
    void app.wavetable
    void app.pos
    void app.zoom
    void app.chordVersion
    redraw()
    window.addEventListener('resize', redraw)
    return () => window.removeEventListener('resize', redraw)
  })
</script>

<h2 style="display:flex;justify-content:space-between;align-items:center">
  Spectrum
  <Select.Root type="single" bind:value={() => String(app.zoom), (v) => (app.zoom = Number(v))}>
    <Select.Trigger id="zoom" size="sm" aria-label="Zoom">~{app.zoom}</Select.Trigger>
    <Select.Content>
      {#each ZOOMS as z (z)}<Select.Item value={String(z)} label={`~${z}`} />{/each}
    </Select.Content>
  </Select.Root>
</h2>
<canvas bind:this={canvas} id="spec" height="220"></canvas>
