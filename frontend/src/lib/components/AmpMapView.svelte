<script lang="ts">
  import { app } from '$lib/state.svelte'
  import { ampMapLevels } from '$lib/logic/dsp/amp-map'
  import { drawAmpMap } from '$lib/render/draw'
  import Legend from '$lib/components/Legend.svelte'
  import ViewerFrame from '$lib/components/kit/ViewerFrame.svelte'
  import ZoomSelect from '$lib/components/kit/ZoomSelect.svelte'

  let { onremove }: { onremove?: () => void } = $props()

  // Worked out once per table and zoom, so moving Position only moves the frame line.
  const levels = $derived(ampMapLevels(app.wavetable?.spectra ?? [], app.zoom))

  // No readout: the frame line carries the current frame's number on the canvas.
  function draw(canvas: HTMLCanvasElement) {
    void app.themeVersion // canvas colours come from the theme
    void app.chordVersion
    drawAmpMap(canvas, levels, app.pos)
  }
</script>

<ViewerFrame title="Spectral Amp Map" canvasId="ampmap" height={220} {draw} {onremove}>
  {#snippet controls()}<ZoomSelect id="ampMapZoom" />{/snippet}
  {#snippet footer()}<Legend />{/snippet}
</ViewerFrame>
