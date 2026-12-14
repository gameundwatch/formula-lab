<script lang="ts">
  import PencilIcon from '@lucide/svelte/icons/pencil'
  import PlusIcon from '@lucide/svelte/icons/plus'
  import UploadIcon from '@lucide/svelte/icons/upload'
  import { Label } from '$lib/components/ui/label'
  import * as Select from '$lib/components/ui/select'
  import { applyTheme, deriveThemeVars } from '$lib/render/theme'
  import { importThemeFromFile, THEMES } from '$lib/services/theme'
  import { app } from '$lib/state.svelte'
  import type { BuiltinThemeId, CustomTheme, ThemeId } from '$lib/types'

  // The palette a swatch shows. A built-in swatch carries data-theme and reads that
  // theme's CSS block; a user theme's swatch gets the same variables inline.
  const SWATCH = ['--bg', '--panel2', '--vio', '--pink', '--sp-wave', '--sp-spectrum', '--sp-phase']
  const CREATE = '__create'
  const IMPORT = '__import'

  let importFile: HTMLInputElement
  let importError = $state('')

  const custom = $derived(app.customThemes.find((t) => t.id === app.theme))
  const builtin = $derived(THEMES.find((t) => t.id === app.theme) ?? THEMES[0])

  function swatchStyle(t: CustomTheme): string {
    const vars = deriveThemeVars(t)
    return SWATCH.map((v) => `${v}:${vars[v]}`).join(';')
  }

  function choose(v: string) {
    if (v === CREATE) {
      app.themeEditor = { mode: 'new' }
      return
    }
    if (v === IMPORT) {
      importFile.click()
      return
    }
    const id = v as ThemeId
    // The DOM changes first, so the views redraw with the new colours.
    applyTheme(id, app.customThemes)
    app.theme = id
    app.themeVersion++
    app.persistTheme()
  }

  // The pencil acts before the item handles the same pointer, so it works on the
  // theme already chosen too (choosing it again changes nothing).
  function edit(t: CustomTheme) {
    if (app.theme !== t.id) choose(t.id)
    app.themeEditor = { mode: 'edit', id: t.id }
  }

  async function onImport(e: Event) {
    const input = e.currentTarget as HTMLInputElement
    const file = input.files?.[0]
    input.value = ''
    if (!file) return
    const res = await importThemeFromFile(file, app.customThemes)
    if (!res.ok) {
      importError = `Import failed: ${res.msg}`
      setTimeout(() => (importError = ''), 4000)
      return
    }
    app.customThemes = [...app.customThemes, res.theme]
    app.persistCustomThemes()
    choose(res.theme.id)
  }
</script>

{#snippet builtinSwatch(id: BuiltinThemeId)}
  <span data-theme={id} data-testid="theme-swatch" class="swatch" aria-hidden="true">
    {#each SWATCH as v (v)}<span style="background:var({v})"></span>{/each}
  </span>
{/snippet}

{#snippet customSwatch(t: CustomTheme)}
  <span style={swatchStyle(t)} data-testid="theme-swatch" class="swatch" aria-hidden="true">
    {#each SWATCH as v (v)}<span style="background:var({v})"></span>{/each}
  </span>
{/snippet}

<div class="flex items-center gap-2">
  <Label for="theme" class="text-(length:--text-label) font-normal tracking-[0.1em] text-(--faint) uppercase">Theme</Label>
  <Select.Root type="single" bind:value={() => app.theme, choose}>
    <Select.Trigger id="theme" data-testid="theme-select">
      {#if custom}{@render customSwatch(custom)}{custom.name}{:else}{@render builtinSwatch(builtin.id)}{builtin.label}{/if}
    </Select.Trigger>
    <Select.Content>
      {#each THEMES as t (t.id)}
        <Select.Item value={t.id} label={t.label} data-testid="theme-option">
          {@render builtinSwatch(t.id)}
          {t.label}
        </Select.Item>
      {/each}
      <Select.Separator />
      {#each app.customThemes as t (t.id)}
        <Select.Item value={t.id} label={t.name} data-testid="theme-option">
          {@render customSwatch(t)}
          <span class="flex-1">{t.name}</span>
          <span
            class="text-(--faint) hover:text-(--text)"
            title="Edit"
            role="presentation"
            data-testid="theme-edit"
            onpointerup={() => edit(t)}
          ><PencilIcon class="size-3.5" /></span>
        </Select.Item>
      {/each}
      <Select.Item value={CREATE} label="Create" data-testid="theme-create"><PlusIcon /> Create</Select.Item>
      <Select.Item value={IMPORT} label="Import" data-testid="theme-import"><UploadIcon /> Import</Select.Item>
    </Select.Content>
  </Select.Root>
  <input
    bind:this={importFile}
    type="file"
    accept="application/json,.json"
    style="display:none"
    data-testid="theme-import-file"
    onchange={onImport}
  />
  {#if importError}<span class="text-(length:--text-label) text-(--error)" role="alert">{importError}</span>{/if}
</div>
