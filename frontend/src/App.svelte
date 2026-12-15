<script lang="ts">
  import { onMount } from 'svelte'
  import { app } from '$lib/state.svelte'
  import Legend from '$lib/components/Legend.svelte'
  import PhaseView from '$lib/components/PhaseView.svelte'
  import SignalCard from '$lib/components/SignalCard.svelte'
  import ThemeEditor from '$lib/components/ThemeEditor.svelte'
  import ThemeSelect from '$lib/components/ThemeSelect.svelte'
  import SnippetModal from '$lib/components/SnippetModal.svelte'
  import SpectrumView from '$lib/components/SpectrumView.svelte'
  import TableView from '$lib/components/TableView.svelte'
  import WaveView from '$lib/components/WaveView.svelte'
  import { WavetablePlayer } from '$lib/data/player.svelte'
  import { loadPreset, savePreset, sharePreset } from '$lib/services/preset'
  import { exportWavetablePng, exportWavetableWav } from '$lib/services/wavetable-export'
  import type { Frame } from '$lib/types'
  import BookOpenIcon from '@lucide/svelte/icons/book-open'
  import DicesIcon from '@lucide/svelte/icons/dices'
  import DownloadIcon from '@lucide/svelte/icons/download'
  import ImageIcon from '@lucide/svelte/icons/image'
  import LinkIcon from '@lucide/svelte/icons/link'
  import UploadIcon from '@lucide/svelte/icons/upload'
  import WaveformIcon from '@lucide/svelte/icons/audio-waveform'
  import { Button } from '$lib/components/ui/button'
  import * as Card from '$lib/components/ui/card'
  import { Input } from '$lib/components/ui/input'
  import * as Select from '$lib/components/ui/select'
  import { Separator } from '$lib/components/ui/separator'
  import { Slider } from '$lib/components/ui/slider'
  import ExportButton from '$lib/components/kit/ExportButton.svelte'
  import Field from '$lib/components/kit/Field.svelte'
  import PlayButton from '$lib/components/kit/PlayButton.svelte'

  let presetFile: HTMLInputElement

  const NOTES = [
    { value: 32.7, label: 'C1' },
    { value: 65.41, label: 'C2' },
    { value: 98.0, label: 'G2' },
    { value: 130.81, label: 'C3' },
    { value: 261.63, label: 'C4' },
  ]
  const FRAME_COUNTS = [1, 16, 64, 128, 256]
  const noteLabel = $derived(NOTES.find((n) => n.value === app.noteHz)?.label ?? '')

  const EMPTY_TABLE: Frame[] = []
  const player = new WavetablePlayer({
    getTable: () => app.wavetable?.table ?? EMPTY_TABLE,
    getFreqHz: () => app.noteHz,
    getPos: () => app.pos,
  })

  function onSavePreset() {
    savePreset(app.presetName, app.canonicalBase, app.chain, app.output)
  }

  async function onLoadPreset(e: Event) {
    const input = e.currentTarget as HTMLInputElement
    const file = input.files?.[0]
    if (file) {
      const preset = await loadPreset(file)
      if (preset) {
        app.base = preset.base
        app.chain = preset.chain
        app.output = preset.output ?? {}
        app.presetName = preset.name
        app.editTarget = { kind: 'base' }
        app.persist()
      }
    }
    input.value = ''
  }

  async function onSharePreset() {
    await sharePreset(app.presetName, app.canonicalBase, app.chain, app.output)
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
      </div>
      <div class="flex items-center gap-3">
        <ThemeSelect />
        <Button variant="outline" id="snippetsBtn" onclick={() => (app.showSnippets = true)}
          ><BookOpenIcon /> Snippets</Button
        >
      </div>
    </div>
    <div class="header-bar">
      <Input
        type="text"
        id="presetName"
        class="flex-1"
        placeholder="Name"
        spellcheck="false"
        autocomplete="off"
        bind:value={app.presetName}
      />
      <div class="header-actions">
        <Button variant="outline" size="icon" title="Save" onclick={onSavePreset}><DownloadIcon /></Button>
        <Button variant="outline" size="icon" title="Load" onclick={() => presetFile.click()}><UploadIcon /></Button>
        <Button variant="outline" size="icon" title="Share" onclick={onSharePreset}><LinkIcon /></Button>
        <input
          bind:this={presetFile}
          type="file"
          accept="application/json,.json"
          style="display:none"
          data-testid="import-preset"
          onchange={onLoadPreset}
        />
        <Separator orientation="vertical" class="mx-1 h-6 data-vertical:self-center" />
        <Button variant="outline" size="icon" title="Reseed" onclick={() => app.reseed()}><DicesIcon /></Button>
      </div>
    </div>
  </header>

  <div class="controls">
    <PlayButton isPlaying={player.isPlaying} onclick={() => player.toggle()} id="play" data-testid="play" />
    <Field label="Note" id="note" class="ctl">
      <Select.Root
        type="single"
        bind:value={() => String(app.noteHz), (v) => (app.noteHz = Number(v))}
      >
        <Select.Trigger id="note">{noteLabel}</Select.Trigger>
        <Select.Content>
          {#each NOTES as n (n.value)}<Select.Item value={String(n.value)} label={n.label} />{/each}
        </Select.Content>
      </Select.Root>
    </Field>
    <Field label="Position" id="pos" class="ctl posrow">
      <div class="pos-field">
        <Slider
          type="single"
          id="pos"
          min={0}
          max={app.frameCount - 1}
          step={1}
          bind:value={app.pos}
        />
        <output id="posval" for="pos">{app.pos}</output>
      </div>
    </Field>
    {#if player.status}<span class="audio-status">{player.status}</span>{/if}
    <Field label="Frames" id="frames" class="ctl">
      <Select.Root
        type="single"
        bind:value={() => String(app.frameCount), (v) => (app.frameCount = Number(v))}
      >
        <Select.Trigger id="frames">{app.frameCount} × 2048</Select.Trigger>
        <Select.Content>
          {#each FRAME_COUNTS as n (n)}<Select.Item value={String(n)} label={String(n)} />{/each}
        </Select.Content>
      </Select.Root>
    </Field>
    <Field label="Export" class="ctl">
      <div class="export-btns">
        <ExportButton ext="wav" icon={WaveformIcon} name="Wav" data-testid="export-wav" onclick={onExportWav} />
        <ExportButton ext="png" icon={ImageIcon} name="Png" data-testid="export-png" onclick={onExportPng} />
      </div>
    </Field>
  </div>

  <SignalCard />

  <div class="view-grid">
    <Card.Root class="panel min-w-0 gap-0 p-3.5">
      <WaveView />
      <TableView />
    </Card.Root>
    <Card.Root class="panel min-w-0 gap-0 p-3.5">
      <SpectrumView />
      <PhaseView />
      <Legend />
    </Card.Root>
  </div>

</div>

<SnippetModal />
{#if app.themeEditor}
  {#key app.themeEditor}<ThemeEditor />{/key}
{/if}
