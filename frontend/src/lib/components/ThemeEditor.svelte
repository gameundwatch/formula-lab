<script lang="ts">
  import DownloadIcon from '@lucide/svelte/icons/download'
  import XIcon from '@lucide/svelte/icons/x'
  import { untrack } from 'svelte'
  import Field from '$lib/components/kit/Field.svelte'
  import { Button } from '$lib/components/ui/button'
  import * as Card from '$lib/components/ui/card'
  import { Input } from '$lib/components/ui/input'
  import * as Select from '$lib/components/ui/select'
  import { Slider } from '$lib/components/ui/slider'
  import { applyTheme, semanticColors } from '$lib/render/theme'
  import {
    exportTheme,
    TONE_CHROMA,
    TONE_LIGHTNESS,
    nextCustomThemeId,
    THEME_BASES,
    THEME_LINE_WIDTHS,
    THEME_NAME_MAX,
    THEME_ON_PRIMARY,
    THEME_RADIUS_MAX,
    THEME_SHADOWS,
    THEMES,
  } from '$lib/services/theme'
  import { app } from '$lib/state.svelte'
  import type {
    BuiltinThemeId,
    ThemeColors,
    ThemeId,
    ThemeOnPrimary,
    ThemeShadow,
    ThemeSpec,
  } from '$lib/types'

  // A panel over the screen, not a modal: the page stays usable and shows the draft
  // as it is edited. Cancel puts the previous theme back.
  const COLORS: { key: keyof ThemeColors; label: string }[] = [
    { key: 'background', label: 'Background' },
    { key: 'panel', label: 'Panel' },
    { key: 'line', label: 'Line' },
    { key: 'text', label: 'Text' },
    { key: 'primary', label: 'Primary' },
    { key: 'accent', label: 'Accent' },
    { key: 'secondary', label: 'Secondary' },
  ]
  const ON_PRIMARY_LABELS: Record<ThemeOnPrimary, string> = {
    auto: 'Auto',
    white: 'White',
    black: 'Black',
  }
  const SHADOW_LABELS: Record<ThemeShadow, string> = {
    none: 'None',
    soft: 'Soft',
    raised: 'Raised',
    hard: 'Hard',
  }

  const editor = app.themeEditor
  const editing = editor?.mode === 'edit' ? app.customThemes.find((t) => t.id === editor.id) : undefined
  const previous: ThemeId = app.theme
  const initialBase: BuiltinThemeId = THEMES.some((t) => t.id === app.theme)
    ? (app.theme as BuiltinThemeId)
    : 'default'
  let base = $state<BuiltinThemeId>(initialBase)

  function fromBase(b: BuiltinThemeId, name: string): ThemeSpec {
    return structuredClone({ name, ...THEME_BASES[b] })
  }

  let draft = $state<ThemeSpec>(
    editing
      ? structuredClone({
          name: editing.name,
          colors: { ...editing.colors },
          tone: { ...editing.tone },
          radius: editing.radius,
          lineWidth: editing.lineWidth,
          shadow: editing.shadow,
          outline: editing.outline,
          shadowColor: editing.shadowColor,
          onPrimary: editing.onPrimary,
        })
      : fromBase(initialBase, 'Custom'),
  )

  // Live preview of the draft on the whole page.
  $effect(() => {
    applyTheme($state.snapshot(draft))
    untrack(() => app.themeVersion++)
  })

  function paint(id: ThemeId) {
    applyTheme(id, app.customThemes)
    app.themeVersion++
  }

  function setBase(b: string) {
    base = b as BuiltinThemeId
    draft = fromBase(base, draft.name)
  }

  function cancel() {
    paint(previous)
    app.themeEditor = null
  }

  function save() {
    const spec = $state.snapshot(draft)
    spec.name = spec.name.trim().slice(0, THEME_NAME_MAX)
    const id = editing ? editing.id : nextCustomThemeId(app.customThemes)
    const theme = { id, ...spec }
    app.customThemes = editing
      ? app.customThemes.map((t) => (t.id === id ? theme : t))
      : [...app.customThemes, theme]
    app.persistCustomThemes()
    app.theme = id
    app.persistTheme()
    paint(id)
    app.themeEditor = null
  }

  function remove() {
    if (!editing) return
    app.customThemes = app.customThemes.filter((t) => t.id !== editing.id)
    app.persistCustomThemes()
    if (app.theme === editing.id || previous === editing.id) app.theme = 'default'
    app.persistTheme()
    paint(app.theme)
    app.themeEditor = null
  }

  const segClass = (on: boolean) => (on ? '' : 'text-(--dim)')

  // The meaning colours this tone gives (spaces, then the formula's parts).
  const tonePreview = $derived.by(() => {
    const h = semanticColors(draft)
    return [h.wave, h.spectrum, h.phase, h.shared, h.operator, h.constant, h.func, h.error]
  })
</script>

<Card.Root
  class="theme-editor fixed top-16 right-4 z-40 max-h-[calc(100vh-5rem)] w-[21rem] gap-3 overflow-y-auto p-3.5"
  role="dialog"
  aria-modal="false"
  aria-label="Theme"
  data-testid="theme-editor"
>
  <div class="flex items-center justify-between">
    <h2 class="text-sm font-semibold">Theme</h2>
    <Button variant="ghost" size="icon-sm" title="Close" onclick={cancel}><XIcon /></Button>
  </div>

  <Field label="Name" id="theme-name" density="form">
    <Input id="theme-name" maxlength={THEME_NAME_MAX} bind:value={draft.name} data-testid="theme-name" />
  </Field>
  <Field label="Base" id="theme-base" density="form">
    <Select.Root type="single" bind:value={() => base, setBase}>
      <Select.Trigger id="theme-base" class="w-full">{THEMES.find((t) => t.id === base)?.label}</Select.Trigger>
      <Select.Content>
        {#each THEMES as t (t.id)}<Select.Item value={t.id} label={t.label} />{/each}
      </Select.Content>
    </Select.Root>
  </Field>

  <div class="theme-editor-colors">
    {#each COLORS as c (c.key)}
      <label class="theme-editor-row">
        <span class="theme-editor-label">{c.label}</span>
        <input type="color" bind:value={draft.colors[c.key]} data-testid="theme-color-{c.key}" />
        <span class="theme-editor-hex">{draft.colors[c.key]}</span>
      </label>
    {/each}
    <div class="theme-editor-row" role="group" aria-label="Contrast" title="Text on the primary colour">
      <span class="theme-editor-label">Contrast</span>
      {#each THEME_ON_PRIMARY as o (o)}
        <Button
          size="xs"
          variant={draft.onPrimary === o ? 'default' : 'outline'}
          class={segClass(draft.onPrimary === o)}
          aria-pressed={draft.onPrimary === o}
          data-testid="theme-on-primary-{o}"
          onclick={() => (draft.onPrimary = o)}>{ON_PRIMARY_LABELS[o]}</Button
        >
      {/each}
    </div>
  </div>

  <div class="theme-editor-colors">
    <div class="theme-editor-row" title="The spaces and the parts of a formula keep their hues; this sets their tone">
      <span class="theme-editor-label">Tone</span>
      <span class="swatch" aria-hidden="true" data-testid="theme-tone-preview">
        {#each tonePreview as c, i (i)}<span style="background:{c}"></span>{/each}
      </span>
    </div>
    <div class="theme-editor-row">
      <span class="theme-editor-label" id="theme-lightness-label">Lightness</span>
      <Slider
        type="single"
        min={TONE_LIGHTNESS.min}
        max={TONE_LIGHTNESS.max}
        step={0.01}
        bind:value={draft.tone.lightness}
        aria-labelledby="theme-lightness-label"
        class="flex-1"
      />
      <span class="theme-editor-hex">{draft.tone.lightness.toFixed(2)}</span>
    </div>
    <div class="theme-editor-row">
      <span class="theme-editor-label" id="theme-chroma-label">Chroma</span>
      <Slider
        type="single"
        min={TONE_CHROMA.min}
        max={TONE_CHROMA.max}
        step={0.01}
        bind:value={draft.tone.chroma}
        aria-labelledby="theme-chroma-label"
        class="flex-1"
      />
      <span class="theme-editor-hex">{draft.tone.chroma.toFixed(2)}</span>
    </div>
  </div>

  <div class="theme-editor-colors">
    <div class="theme-editor-row">
      <span class="theme-editor-label" id="theme-radius-label">Radius</span>
      <Slider
        type="single"
        min={0}
        max={THEME_RADIUS_MAX}
        step={1}
        bind:value={draft.radius}
        aria-labelledby="theme-radius-label"
        class="flex-1"
      />
      <span class="theme-editor-hex">{draft.radius}px</span>
    </div>
    <div class="theme-editor-row" role="group" aria-label="Line">
      <span class="theme-editor-label">Line</span>
      {#each THEME_LINE_WIDTHS as w (w)}
        <Button
          size="xs"
          variant={draft.lineWidth === w ? 'default' : 'outline'}
          class={segClass(draft.lineWidth === w)}
          aria-pressed={draft.lineWidth === w}
          onclick={() => (draft.lineWidth = w)}>{w}px</Button
        >
      {/each}
    </div>
    <div class="theme-editor-row" role="group" aria-label="Shadow">
      <span class="theme-editor-label">Shadow</span>
      {#each THEME_SHADOWS as s (s)}
        <Button
          size="xs"
          variant={draft.shadow === s ? 'default' : 'outline'}
          class={segClass(draft.shadow === s)}
          aria-pressed={draft.shadow === s}
          onclick={() => (draft.shadow = s)}>{SHADOW_LABELS[s]}</Button
        >
      {/each}
      <input type="color" bind:value={draft.shadowColor} aria-label="Shadow colour" title="Colour" data-testid="theme-shadow-color" />
    </div>
    <div class="theme-editor-row" role="group" aria-label="Outline" title="A line around filled buttons">
      <span class="theme-editor-label">Outline</span>
      {#each [true, false] as o (o)}
        <Button
          size="xs"
          variant={draft.outline === o ? 'default' : 'outline'}
          class={segClass(draft.outline === o)}
          aria-pressed={draft.outline === o}
          data-testid="theme-outline-{o ? 'on' : 'off'}"
          onclick={() => (draft.outline = o)}>{o ? 'On' : 'Off'}</Button
        >
      {/each}
    </div>
  </div>

  <div class="flex items-center gap-1">
    {#if editing}
      <Button variant="ghost" size="sm" class="text-(--error)" onclick={remove} data-testid="theme-delete">Delete</Button>
    {/if}
    <Button
      variant="ghost"
      size="sm"
      onclick={() => exportTheme($state.snapshot(draft))}
      data-testid="theme-export"><DownloadIcon /> Export</Button
    >
    <span class="flex-1"></span>
    <Button variant="ghost" size="sm" onclick={cancel}>Cancel</Button>
    <Button size="sm" disabled={!draft.name.trim()} onclick={save} data-testid="theme-save">Save</Button>
  </div>
</Card.Root>
