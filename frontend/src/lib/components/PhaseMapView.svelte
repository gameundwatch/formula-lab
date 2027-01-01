<script lang="ts">
  import { app } from '$lib/state.svelte'
  import { drawPhaseMap } from '$lib/render/draw'
  import ViewerFrame from '$lib/components/kit/ViewerFrame.svelte'
  import ZoomSelect from '$lib/components/kit/ZoomSelect.svelte'

  let { onremove }: { onremove?: () => void } = $props()

  // No readout: the picture is read by its colours, which the key under it names.
  function draw(canvas: HTMLCanvasElement) {
    void app.themeVersion // canvas colours come from the theme
    drawPhaseMap(canvas, app.wavetable?.phases ?? [], app.pos, app.zoom)
  }
</script>

<ViewerFrame title="Spectral Phase Map" canvasId="phasemap" height={220} {draw} {onremove}>
  {#snippet controls()}<ZoomSelect id="phaseMapZoom" />{/snippet}
  {#snippet footer()}
    <div class="phase-key" aria-label="Phase colours, -0.5 to 0.5 cycles">
      <span>-0.5</span><span class="phase-key-bar"></span><span>0.5 cyc</span>
    </div>
  {/snippet}
</ViewerFrame>
