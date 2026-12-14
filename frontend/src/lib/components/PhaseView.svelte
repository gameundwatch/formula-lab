<script lang="ts">
  import { app } from '$lib/state.svelte'
  import { drawPhase } from '$lib/render/draw'

  let canvas: HTMLCanvasElement
  let info = $state('')

  function redraw() {
    if (!canvas) return
    const wt = app.wavetable
    const arr = wt && wt.phases.length ? wt.phases[Math.min(app.pos, wt.phases.length - 1)] : null
    info = drawPhase(canvas, arr, app.zoom)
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

<h2 style="display:flex;justify-content:space-between;align-items:center;margin-top:12px">
  Phase
  <span id="phaseinfo" style="font-family:var(--mono);font-size:10.5px;color:var(--readout);text-transform:none;letter-spacing:0">{info}</span>
</h2>
<canvas bind:this={canvas} id="phasec" height="150"></canvas>
