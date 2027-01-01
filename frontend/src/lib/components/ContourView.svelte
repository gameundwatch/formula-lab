<script lang="ts">
  import { app } from '$lib/state.svelte'
  import { contourOfTable } from '$lib/logic/dsp/contour'
  import { drawContour } from '$lib/render/draw'
  import ViewerFrame from '$lib/components/kit/ViewerFrame.svelte'

  let { onremove }: { onremove?: () => void } = $props()

  // Recomputed only when the wavetable changes, not when the Position moves.
  const points = $derived(app.wavetable ? contourOfTable(app.wavetable.spectra) : [])

  const fmt = (v: number, digits: number) =>
    Number.isNaN(v) ? '-' : v === Number.POSITIVE_INFINITY ? '∞' : v.toFixed(digits)

  // The three values at the current Position, in the legend's order.
  const readout = $derived.by(() => {
    if (!points.length) return ''
    const p = points[Math.min(app.pos, points.length - 1)]
    return `C ${fmt(p.centroid, 1)} · S ${fmt(p.spread, 1)} · O/E ${fmt(p.oddEven, 2)}`
  })

  function draw(canvas: HTMLCanvasElement) {
    void app.themeVersion // canvas colours come from the theme
    drawContour(canvas, points, app.pos)
  }
</script>

<ViewerFrame
  title="Spectral Contour"
  canvasId="contour"
  height={180}
  {draw}
  {onremove}
  {readout}
  readoutId="contourReadout"
/>
