<script lang="ts">
  import { app } from '$lib/state.svelte'
  import { waveformStats } from '$lib/logic/dsp/stats'
  import { drawStats, STAT_LINES } from '$lib/render/draw'
  import ViewerFrame from '$lib/components/kit/ViewerFrame.svelte'

  let { onremove }: { onremove?: () => void } = $props()

  // What each line measures, for the legend's tooltips.
  const HINTS: Record<(typeof STAT_LINES)[number]['key'], string> = {
    peak: 'Largest absolute sample (left axis)',
    rms: 'Root mean square level (left axis)',
    crest: 'Peak over RMS in dB (right axis)',
    dc: 'Mean of the samples (left axis)',
    edge: 'Step from the last sample to the first, where the cycle loops (left axis)',
    delta: 'RMS of the change from the previous frame (left axis)',
  }

  // Computed once per wavetable, not on every redraw.
  const stats = $derived(app.wavetable ? waveformStats(app.wavetable.table) : null)
  const sel = $derived(stats ? Math.max(0, Math.min(app.pos, stats.peak.length - 1)) : 0)

  function value(key: (typeof STAT_LINES)[number]['key']): string {
    const v = stats?.[key][sel]
    if (v === undefined || Number.isNaN(v)) return '–'
    return key === 'crest' ? `${v.toFixed(2)} dB` : v.toFixed(3)
  }

  // No readout: the legend under the canvas gives every line's value at the current frame.
  function draw(canvas: HTMLCanvasElement) {
    void app.themeVersion // canvas colours come from the theme
    drawStats(canvas, stats, app.pos)
  }
</script>

<ViewerFrame title="Waveform Stats" canvasId="stats" height={160} {draw} {onremove}>
  {#snippet footer()}
    <ul class="stat-legend" aria-label="Values at the current frame">
      {#each STAT_LINES as line (line.key)}
        <li title={HINTS[line.key]} data-stat={line.key}>
          <span class="stat-swatch" class:dashed={line.dash} style:--swatch="var({line.color})"></span>
          {line.label}
          <output>{value(line.key)}</output>
        </li>
      {/each}
    </ul>
  {/snippet}
</ViewerFrame>
