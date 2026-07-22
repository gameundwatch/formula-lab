<script lang="ts">
  import { app } from '$lib/state.svelte'
  import { CHORD_ENABLED, hueOf, NOTE_NAMES, PC_TARGETS } from '$lib/logic/dsp/chroma'

  let enabled = $state(new Set(CHORD_ENABLED))

  function toggle(pc: number) {
    if (CHORD_ENABLED.has(pc)) CHORD_ENABLED.delete(pc)
    else CHORD_ENABLED.add(pc)
    enabled = new Set(CHORD_ENABLED)
    app.chordVersion++
  }

  function keyStyle(pc: number, on: boolean): string {
    const hue = hueOf(PC_TARGETS[pc])
    return on
      ? `background:hsl(${hue} 90% 60%);color:#0b0a12;box-shadow:0 0 0 1px hsl(${hue} 95% 70%)`
      : `background:hsl(${hue} 18% 22%);color:#7a7593;box-shadow:none`
  }
</script>

<div class="legend" id="legend">
  {#each NOTE_NAMES as name, pc (pc)}
    <button
      class="key"
      type="button"
      data-pc={pc}
      style={keyStyle(pc, enabled.has(pc))}
      title={`${name}(クリックで切替)`}
      onclick={() => toggle(pc)}>{name}</button>
  {/each}
  <span class="note">← クリックで和音構成音を切替(デフォルトはR/3/5)</span>
</div>
