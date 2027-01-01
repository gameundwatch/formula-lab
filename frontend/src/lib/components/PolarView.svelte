<script lang="ts">
  import { app } from '$lib/state.svelte'
  import { drawPolar } from '$lib/render/draw'
  import ViewerFrame from '$lib/components/kit/ViewerFrame.svelte'

  let { onremove }: { onremove?: () => void } = $props()

  // No readout: the 2D Waveform already gives the crest factor of the same frame.
  function draw(canvas: HTMLCanvasElement) {
    void app.themeVersion // canvas colours come from the theme
    const wt = app.wavetable
    const frame = wt ? wt.table[Math.min(app.pos, wt.table.length - 1)] : undefined
    drawPolar(canvas, frame)
  }
</script>

<ViewerFrame title="Polar Waveform" canvasId="polar" height={220} {draw} {onremove} />
