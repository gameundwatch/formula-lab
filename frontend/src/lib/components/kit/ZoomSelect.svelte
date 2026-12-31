<script lang="ts">
  import { app } from '$lib/state.svelte'
  import * as Select from '$lib/components/ui/select'

  // How many harmonics the harmonic viewers show. Every viewer that reads app.zoom
  // has its own copy of this control, and they all move together.
  const ZOOMS = [64, 128, 256, 512, 1024]

  let { id }: { id: string } = $props()
</script>

<Select.Root type="single" bind:value={() => String(app.zoom), (v) => (app.zoom = Number(v))}>
  <Select.Trigger {id} size="sm" aria-label="Zoom">~{app.zoom}</Select.Trigger>
  <Select.Content>
    {#each ZOOMS as z (z)}<Select.Item value={String(z)} label={`~${z}`} />{/each}
  </Select.Content>
</Select.Root>
