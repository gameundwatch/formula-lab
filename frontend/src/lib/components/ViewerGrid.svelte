<script lang="ts">
  import type { Component } from 'svelte'
  import { app } from '$lib/state.svelte'
  import { VIEWER_KINDS } from '$lib/services/viewer'
  import type { ViewerKind } from '$lib/types'
  import PlusIcon from '@lucide/svelte/icons/plus'
  import { Button } from '$lib/components/ui/button'
  import * as Card from '$lib/components/ui/card'
  import AmpMapView from './AmpMapView.svelte'
  import PhaseMapView from './PhaseMapView.svelte'
  import ContourView from './ContourView.svelte'
  import IntervalView from './IntervalView.svelte'
  import PhaseView from './PhaseView.svelte'
  import PolarView from './PolarView.svelte'
  import SpectrumView from './SpectrumView.svelte'
  import StatsView from './StatsView.svelte'
  import TableView from './TableView.svelte'
  import WaveView from './WaveView.svelte'

  // Every kind of viewer, by the name the + Viewer menu shows.
  const VIEWERS: Record<ViewerKind, { title: string; view: Component<{ onremove?: () => void }> }> = {
    'waveform-2d': { title: '2D Waveform', view: WaveView },
    'waveform-3d': { title: '3D Waveform', view: TableView },
    'spectral-amp': { title: 'Spectral Amp', view: SpectrumView },
    'spectral-phase': { title: 'Spectral Phase', view: PhaseView },
    'spectral-amp-map': { title: 'Spectral Amp Map', view: AmpMapView },
    'spectral-phase-map': { title: 'Spectral Phase Map', view: PhaseMapView },
    'waveform-stats': { title: 'Waveform Stats', view: StatsView },
    'waveform-polar': { title: 'Polar Waveform', view: PolarView },
    'spectral-contour': { title: 'Spectral Contour', view: ContourView },
    'spectral-interval': { title: 'Spectral Interval', view: IntervalView },
  }

  const hidden = $derived(VIEWER_KINDS.filter((k) => !app.viewers.includes(k)))

  let menuOpen = $state(false)
  let menu = $state<HTMLElement>()

  function add(kind: ViewerKind) {
    app.addViewer(kind)
    menuOpen = false
  }

  // The menu closes on Escape and on a press anywhere outside it.
  function onWindowPointer(e: PointerEvent) {
    if (menuOpen && menu && !menu.contains(e.target as Node)) menuOpen = false
  }
  function onWindowKey(e: KeyboardEvent) {
    if (menuOpen && e.key === 'Escape') menuOpen = false
  }
</script>

<svelte:window onpointerdown={onWindowPointer} onkeydown={onWindowKey} />

<div class="viewer-grid" data-testid="viewer-grid">
  {#each app.viewers as kind (kind)}
    {@const View = VIEWERS[kind].view}
    <Card.Root class="panel min-w-0 gap-0 p-3.5" data-viewer={kind}>
      <View onremove={() => app.removeViewer(kind)} />
    </Card.Root>
  {/each}
</div>

{#if hidden.length}
  <div class="viewer-add" bind:this={menu}>
    <Button
      variant="outline"
      class="ghost-row w-full justify-start"
      aria-haspopup="menu"
      aria-expanded={menuOpen}
      onclick={() => (menuOpen = !menuOpen)}><PlusIcon /> Viewer</Button
    >
    {#if menuOpen}
      <div class="viewer-menu" role="menu" aria-label="Add a viewer">
        {#each hidden as kind (kind)}
          <button type="button" role="menuitem" class="viewer-menu-item" onclick={() => add(kind)}
            >{VIEWERS[kind].title}</button
          >
        {/each}
      </div>
    {/if}
  </div>
{/if}
