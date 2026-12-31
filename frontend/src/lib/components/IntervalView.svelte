<script lang="ts">
  import { app } from '$lib/state.svelte'
  import { drawInterval } from '$lib/render/draw'
  import Legend from '$lib/components/Legend.svelte'
  import ViewerFrame from '$lib/components/kit/ViewerFrame.svelte'
  import ZoomSelect from '$lib/components/kit/ZoomSelect.svelte'

  let { onremove }: { onremove?: () => void } = $props()

  // No readout: each bar carries its own interval label.
  function draw(canvas: HTMLCanvasElement) {
    void app.themeVersion // canvas colours come from the theme
    void app.chordVersion
    const wt = app.wavetable
    const mag = wt ? wt.spectra[Math.min(app.pos, wt.spectra.length - 1)] : undefined
    drawInterval(canvas, mag, app.zoom)
  }
</script>

<ViewerFrame title="Spectral Interval" canvasId="intervalc" height={220} {draw} {onremove}>
  {#snippet controls()}<ZoomSelect id="intervalZoom" />{/snippet}
  {#snippet footer()}<Legend />{/snippet}
</ViewerFrame>
