<script lang="ts">
  import { Label } from '$lib/components/ui/label'
  import * as Select from '$lib/components/ui/select'
  import { applyTheme } from '$lib/render/theme'
  import { THEMES } from '$lib/services/theme'
  import { app } from '$lib/state.svelte'
  import type { ThemeId } from '$lib/types'

  // Each swatch carries data-theme, so its cells read that theme's palette
  // whatever theme the page itself is in.
  const SWATCH = ['--bg', '--panel2', '--vio', '--pink', '--sp-wave', '--sp-spectrum', '--sp-phase']

  const current = $derived(THEMES.find((t) => t.id === app.theme) ?? THEMES[0])

  function choose(v: string) {
    const id = v as ThemeId
    // The DOM changes first, so the views redraw with the new colours.
    applyTheme(id)
    app.theme = id
    app.persistTheme()
  }
</script>

{#snippet swatch(id: ThemeId)}
  <span
    data-theme={id}
    data-testid="theme-swatch"
    class="inline-flex h-[1.1em] shrink-0 overflow-hidden rounded-sm border border-(--line)"
    aria-hidden="true"
  >
    {#each SWATCH as v (v)}<span class="w-[0.6em]" style="background:var({v})"></span>{/each}
  </span>
{/snippet}

<div class="flex items-center gap-2">
  <Label for="theme" class="text-(length:--text-label) font-normal tracking-[0.1em] text-(--faint) uppercase">Theme</Label>
  <Select.Root type="single" bind:value={() => app.theme, choose}>
    <Select.Trigger id="theme" data-testid="theme-select">
      {@render swatch(current.id)}
      {current.label}
    </Select.Trigger>
    <Select.Content>
      {#each THEMES as t (t.id)}
        <Select.Item value={t.id} label={t.label} data-testid="theme-option">
          {@render swatch(t.id)}
          {t.label}
        </Select.Item>
      {/each}
    </Select.Content>
  </Select.Root>
</div>
