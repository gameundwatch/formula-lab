<script lang="ts">
  import { app } from '$lib/state.svelte'
  import { drawWave } from '$lib/render/draw'

  let canvas: HTMLCanvasElement
  let crest = $state('')

  function redraw() {
    if (!canvas) return
    const wt = app.wavetable
    const frame = wt ? wt.table[Math.min(app.pos, wt.table.length - 1)] : undefined
    crest = drawWave(canvas, frame)
  }

  $effect(() => {
    // reactive deps
    void app.wavetable
    void app.pos
    redraw()
    window.addEventListener('resize', redraw)
    return () => window.removeEventListener('resize', redraw)
  })
</script>

<h2 style="display:flex;justify-content:space-between">
  Waveform — current frame
  <span id="crest" style="font-family:var(--mono);font-size:11px;color:#ffd9a0;text-transform:none;letter-spacing:0">{crest}</span>
</h2>
<canvas bind:this={canvas} id="wave" height="220"></canvas>
