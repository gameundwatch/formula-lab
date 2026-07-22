<script lang="ts">
  import { app } from '$lib/state.svelte'
  import { drawSpec } from '$lib/render/draw'

  let canvas: HTMLCanvasElement

  function redraw() {
    if (!canvas) return
    const wt = app.wavetable
    const mag = wt ? wt.spectra[Math.min(app.pos, wt.spectra.length - 1)] : undefined
    drawSpec(canvas, mag, app.zoom)
  }

  $effect(() => {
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
  Spectrum — chroma view
  <select id="zoom" style="font-size:11px;padding:3px 7px" bind:value={app.zoom}>
    <option value={64}>~64</option>
    <option value={128}>~128</option>
    <option value={256}>~256</option>
    <option value={512}>~512</option>
  </select>
</h2>
<canvas bind:this={canvas} id="spec" height="220"></canvas>
