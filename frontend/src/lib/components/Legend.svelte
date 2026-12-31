<script lang="ts">
  import { app } from '$lib/state.svelte'
  import { CHORD_ENABLED, hueOf, NOTE_NAMES, PC_TARGETS } from '$lib/logic/dsp/chroma'
  import ChordKey from '$lib/components/kit/ChordKey.svelte'

  // Each harmonic viewer has its own legend; they share CHORD_ENABLED, and
  // app.chordVersion tells every copy when one of them changed it.
  let { id }: { id?: string } = $props()

  const enabled = $derived.by(() => {
    void app.chordVersion
    return new Set(CHORD_ENABLED)
  })

  function toggle(pc: number) {
    if (CHORD_ENABLED.has(pc)) CHORD_ENABLED.delete(pc)
    else CHORD_ENABLED.add(pc)
    app.chordVersion++
  }
</script>

<div class="legend" {id}>
  {#each NOTE_NAMES as name, pc (pc)}
    <ChordKey
      class="key"
      data-pc={pc}
      {name}
      hue={hueOf(PC_TARGETS[pc])}
      pressed={enabled.has(pc)}
      onPressedChange={() => toggle(pc)}
    />
  {/each}
</div>
