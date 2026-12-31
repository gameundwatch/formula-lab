<script lang="ts">
  import { app } from '$lib/state.svelte'
  import { drawWave } from '$lib/render/draw'
  import ViewerFrame from '$lib/components/kit/ViewerFrame.svelte'

  let { onremove }: { onremove?: () => void } = $props()

  let crest = $state('')

  function draw(canvas: HTMLCanvasElement) {
    void app.themeVersion // canvas colours come from the theme
    const wt = app.wavetable
    const frame = wt ? wt.table[Math.min(app.pos, wt.table.length - 1)] : undefined
    crest = drawWave(canvas, frame)
  }
</script>

<ViewerFrame title="2D Waveform" canvasId="wave" height={220} {draw} {onremove} readout={crest} readoutId="crest" />
