<script module lang="ts">
  import type { FormulaSpace, Stage } from '$lib/types'

  export const SPACE_LABEL: Record<FormulaSpace, string> = {
    wave: 'Wave',
    spectrum: 'Spectrum',
    phase: 'Phase',
  }

  const ids = new WeakMap<Stage, string>()
  let nextId = 0
  export function stageId(stage: Stage): string {
    let id = ids.get(stage)
    if (!id) {
      id = `stage-${nextId++}`
      ids.set(stage, id)
    }
    return id
  }
</script>

<script lang="ts">
  import { createSortable } from '@dnd-kit/svelte/sortable'
  import { app } from '$lib/state.svelte'
  import GripVerticalIcon from '@lucide/svelte/icons/grip-vertical'
  import XIcon from '@lucide/svelte/icons/x'
  import { Button } from '$lib/components/ui/button'
  import { Toggle } from '$lib/components/ui/toggle'
  import SpaceBadge from '$lib/components/kit/SpaceBadge.svelte'
  import Editor from './Editor.svelte'
  import OutputModeSwitch from '$lib/components/kit/OutputModeSwitch.svelte'
  import { defaultOutput } from '$lib/logic/dsp/generate'

  let {
    stage,
    i,
    isOpen,
    isLifted = false,
    ongripkey,
  }: {
    stage: Stage
    i: number
    isOpen: boolean
    /** Picked up from the keyboard and waiting for the arrow keys */
    isLifted?: boolean
    ongripkey?: (e: KeyboardEvent) => void
  } = $props()

  const sortable = createSortable({
    get id() {
      return stageId(stage)
    },
    get index() {
      return i
    },
  })
</script>

<div
  class="summary-row"
  class:open={isOpen}
  class:muted={stage.isMuted}
  class:lifted={isLifted}
  data-idx={i}
  data-testid="chain-row"
  data-space={stage.type}
  role="listitem"
  {@attach sortable.attach}
>
  <span class="row-lead">
    <span
      class="drag-handle"
      data-testid="drag-handle"
      role="button"
      tabindex="0"
      aria-label="Move"
      aria-pressed={isLifted}
      onkeydown={ongripkey}
      {@attach sortable.attachHandle}><GripVerticalIcon class="size-3.5" /></span>
    <SpaceBadge
      space={stage.type}
      label={SPACE_LABEL[stage.type]}
      class="summary-badge"
      onclick={(e) => {
        e.stopPropagation()
        app.cycleStageSpace(i)
      }}
    />
  </span>
  <Editor
    value={stage.src}
    vars={app.varsFor(stage.type)}
    space={stage.type}
    {isOpen}
    oninput={(v) => app.setStageSrc(i, v)}
    onopen={() => {
      app.editTarget = { kind: 'stage', i }
    }}
  />
  <div class="chain-ops">
    <OutputModeSwitch
      value={stage.output ?? defaultOutput(stage.type)}
      space={stage.type}
      onchange={(mode) => app.setStageOutput(i, mode)}
      data-testid="stage-output"
    />
    <!-- Off: red line and red text. On: filled red, so a muted stage reads at a glance. -->
    <Toggle
      variant="outline"
      size="sm"
      class={[
        'mute border-(--destructive)/40 text-(--destructive) hover:border-(--destructive) hover:bg-(--destructive)/10 hover:text-(--destructive)',
        'aria-pressed:border-(--filled-line) aria-pressed:bg-(--destructive) aria-pressed:text-(--destructive-foreground)',
        'data-[state=on]:border-(--filled-line) data-[state=on]:bg-(--destructive) data-[state=on]:text-(--destructive-foreground)',
      ].join(' ')}
      pressed={stage.isMuted}
      onPressedChange={() => app.toggleMute(i)}>Mute</Toggle
    >
    <Button
      variant="destructive"
      size="icon-sm"
      title="Delete"
      data-testid="stage-delete"
      onclick={(e: MouseEvent) => {
        e.stopPropagation()
        app.removeStage(i)
      }}><XIcon /></Button
    >
  </div>
</div>
