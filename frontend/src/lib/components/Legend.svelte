<script lang="ts">
  import { app } from '$lib/state.svelte'
  import { CHORD_ENABLED, hueOf, NOTE_NAMES, PC_TARGETS } from '$lib/logic/dsp/chroma'
  import ChordKey from '$lib/components/kit/ChordKey.svelte'

  let enabled = $state(new Set(CHORD_ENABLED))

  function toggle(pc: number) {
    if (CHORD_ENABLED.has(pc)) CHORD_ENABLED.delete(pc)
    else CHORD_ENABLED.add(pc)
    enabled = new Set(CHORD_ENABLED)
    app.chordVersion++
  }

</script>

<div class="legend" id="legend">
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
