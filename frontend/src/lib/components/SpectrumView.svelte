<script lang="ts">
  import { app } from '$lib/state.svelte'
  import { drawSpec } from '$lib/render/draw'
  import * as Select from '$lib/components/ui/select'
  import ViewerFrame from '$lib/components/kit/ViewerFrame.svelte'

  const ZOOMS = [64, 128, 256, 512, 1024]

  function draw(canvas: HTMLCanvasElement) {
    void app.themeVersion // canvas colours come from the theme
    void app.chordVersion
    const wt = app.wavetable
    const mag = wt ? wt.spectra[Math.min(app.pos, wt.spectra.length - 1)] : undefined
    drawSpec(canvas, mag, app.zoom)
  }
</script>

<ViewerFrame title="Spectrum" canvasId="spec" height={220} {draw}>
  {#snippet controls()}
    <Select.Root type="single" bind:value={() => String(app.zoom), (v) => (app.zoom = Number(v))}>
      <Select.Trigger id="zoom" size="sm" aria-label="Zoom">~{app.zoom}</Select.Trigger>
      <Select.Content>
        {#each ZOOMS as z (z)}<Select.Item value={String(z)} label={`~${z}`} />{/each}
      </Select.Content>
    </Select.Root>
  {/snippet}
</ViewerFrame>
