<script lang="ts">
  import { onMount } from 'svelte'
  import { app } from '$lib/state.svelte'
  import Legend from '$lib/components/Legend.svelte'
  import PhaseView from '$lib/components/PhaseView.svelte'
  import SignalCard from '$lib/components/SignalCard.svelte'
  import SnippetModal from '$lib/components/SnippetModal.svelte'
  import SpectrumView from '$lib/components/SpectrumView.svelte'
  import TableView from '$lib/components/TableView.svelte'
  import WaveView from '$lib/components/WaveView.svelte'
  import { WavetablePlayer } from '$lib/data/player.svelte'
  import { loadPreset, savePreset, sharePreset } from '$lib/services/preset'
  import { exportWavetablePng, exportWavetableWav } from '$lib/services/wavetable-export'
  import type { Frame } from '$lib/types'

  let presetFile: HTMLInputElement

  const EMPTY_TABLE: Frame[] = []
  const player = new WavetablePlayer({
    getTable: () => app.wavetable?.table ?? EMPTY_TABLE,
    getFreqHz: () => app.noteHz,
    getPos: () => app.pos,
  })

  function onSavePreset() {
    savePreset(app.presetName, app.canonicalBase, app.chain)
  }

  async function onLoadPreset(e: Event) {
    const input = e.currentTarget as HTMLInputElement
    const file = input.files?.[0]
    if (file) {
      const preset = await loadPreset(file)
      if (preset) {
        app.base = preset.base
        app.chain = preset.chain
        app.presetName = preset.name
        app.editTarget = { kind: 'base' }
        app.persist()
      }
    }
    input.value = ''
  }

  async function onSharePreset() {
    await sharePreset(app.presetName, app.canonicalBase, app.chain)
  }

  function onExportWav() {
    if (app.wavetable) exportWavetableWav(app.wavetable.table)
  }

  function onExportPng() {
    if (app.wavetable) void exportWavetablePng(app.wavetable.table)
  }

  $effect(() => {
    if (app.pos > app.frameCount - 1) app.pos = app.frameCount - 1
  })

  $effect(() => player.sync())

  onMount(() => {
    app.init()
    player.preload().catch(() => {})
  })
</script>

<div class="wrap">
  <header>
    <div class="header-top">
      <div class="header-title">
        <h1>FORMULA <span class="grad">LAB</span></h1>
        <span class="sub">Spectral / Additive Wavetable Editor · Serum 2 formula compatible</span>
      </div>
      <button class="btn" id="snippetsBtn" onclick={() => (app.showSnippets = true)}><i class="fa-solid fa-book"></i> Snippets</button>
    </div>
    <div class="header-bar">
      <input
        type="text"
        id="presetName"
        class="preset-name"
        placeholder="preset name"
        spellcheck="false"
        autocomplete="off"
        bind:value={app.presetName}
      />
      <div class="header-actions">
        <button class="btn icon-btn" title="Save" onclick={onSavePreset}><i class="fa-solid fa-download"></i></button>
        <button class="btn icon-btn" title="Load" onclick={() => presetFile.click()}><i class="fa-solid fa-upload"></i></button>
        <button class="btn icon-btn" title="Share" onclick={onSharePreset}><i class="fa-solid fa-link"></i></button>
        <input
          bind:this={presetFile}
          type="file"
          accept="application/json,.json"
          style="display:none"
          data-testid="import-preset"
          onchange={onLoadPreset}
        />
        <span class="header-sep"></span>
        <button class="btn icon-btn" title="Reseed" onclick={() => app.reseed()}><i class="fa-solid fa-dice"></i></button>
      </div>
    </div>
  </header>

  <div class="controls">
    <button
      class="btn primary play-btn"
      id="play"
      data-testid="play"
      aria-label={player.isPlaying ? 'Stop' : 'Play'}
      title={player.isPlaying ? 'Stop' : 'Play'}
      onclick={() => player.toggle()}
      ><i class="fa-solid {player.isPlaying ? 'fa-stop' : 'fa-play'}"></i></button
    >
    <div class="ctl">
      <label for="note">Note</label>
      <select id="note" bind:value={app.noteHz}>
        <option value={32.7}>C1</option>
        <option value={65.41}>C2</option>
        <option value={98.0}>G2</option>
        <option value={130.81}>C3</option>
        <option value={261.63}>C4</option>
      </select>
    </div>
    <div class="ctl posrow">
      <label for="pos">Position</label>
      <div class="pos-field">
        <input type="range" id="pos" min="0" max={app.frameCount - 1} step="1" bind:value={app.pos} />
        <output id="posval" for="pos">{app.pos}</output>
      </div>
    </div>
    {#if player.status}<span class="audio-status">{player.status}</span>{/if}
    <span class="controls-sep"></span>
    <div class="ctl">
      <label for="frames">Frames <span id="framecountlbl">× 2048</span></label>
      <select id="frames" bind:value={app.frameCount}>
        <option value={1}>1</option>
        <option value={16}>16</option>
        <option value={64}>64</option>
        <option value={128}>128</option>
        <option value={256}>256</option>
      </select>
    </div>
    <div class="ctl">
      <span class="ctl-label">Export</span>
      <div class="export-btns">
        <button class="btn" data-testid="export-wav" aria-label="Export .wav" title="Export" onclick={onExportWav}
          ><i class="fa-solid fa-wave-square"></i><span class="ext">.wav</span></button
        >
        <button class="btn" data-testid="export-png" aria-label="Export .png" title="Export" onclick={onExportPng}
          ><i class="fa-solid fa-image"></i><span class="ext">.png</span></button
        >
      </div>
    </div>
  </div>

  <SignalCard />

  <div class="grid">
    <div class="panel">
      <WaveView />
      <TableView />
    </div>
    <div class="panel">
      <SpectrumView />
      <PhaseView />
      <Legend />
    </div>
  </div>

</div>

<SnippetModal />
