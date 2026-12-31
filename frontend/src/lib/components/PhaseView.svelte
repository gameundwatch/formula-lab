<script lang="ts">
  import { app } from '$lib/state.svelte'
  import { drawPhase } from '$lib/render/draw'
  import ViewerFrame from '$lib/components/kit/ViewerFrame.svelte'

  // No readout: the axis is fixed to -0.5..0.5 cycles, which the canvas labels itself.
  function draw(canvas: HTMLCanvasElement) {
    void app.themeVersion // canvas colours come from the theme
    void app.chordVersion
    const wt = app.wavetable
    const arr = wt && wt.phases.length ? wt.phases[Math.min(app.pos, wt.phases.length - 1)] : null
    drawPhase(canvas, arr, app.zoom)
  }
</script>

<ViewerFrame title="Phase" canvasId="phasec" height={150} {draw} />
