<script lang="ts">
  import { app } from '$lib/state.svelte'
  import { drawPhase } from '$lib/render/draw'
  import ViewerFrame from '$lib/components/kit/ViewerFrame.svelte'

  let info = $state('')

  function draw(canvas: HTMLCanvasElement) {
    void app.themeVersion // canvas colours come from the theme
    void app.chordVersion
    const wt = app.wavetable
    const arr = wt && wt.phases.length ? wt.phases[Math.min(app.pos, wt.phases.length - 1)] : null
    info = drawPhase(canvas, arr, app.zoom)
  }
</script>

<ViewerFrame title="Phase" canvasId="phasec" height={150} {draw} readout={info} readoutId="phaseinfo" />
