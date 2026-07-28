<script module lang="ts">
  import type { FormulaSpace, Stage } from '$lib/types'

  // The badge is the row's space, shown and cycled — ADR-0004.
  export const SPACE_LABEL: Record<FormulaSpace, string> = {
    wave: 'Wave',
    spectrum: 'Spectrum',
    phase: 'Phase',
  }

  // The sortable id is runtime state, never part of the contract — ADR-0005.
  // Stage objects survive both edits (in-place) and reordering (splice), which
  // is what `{#each ... (stage)}` already relies on (ADR-0003).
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
  import Editor from './Editor.svelte'

  let { stage, i, isOpen }: { stage: Stage; i: number; isOpen: boolean } = $props()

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
  data-idx={i}
  role="listitem"
  {@attach sortable.attach}
>
  <span class="row-lead">
    <span
      class="drag-handle"
      title="ドラッグ、またはSpace＋矢印キーで並べ替え"
      role="button"
      tabindex="0"
      {@attach sortable.attachHandle}><i class="fa-solid fa-grip-vertical"></i></span>
    <button
      class="summary-badge space-{stage.type}"
      title="クリックで変数空間を切替(Wave → Spectrum → Phase)"
      onclick={(e) => {
        e.stopPropagation()
        app.cycleStageSpace(i)
      }}>{SPACE_LABEL[stage.type]}</button>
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
    <button
      class="adv-btn adv-op mute"
      class:on-mute={stage.isMuted}
      title="Mute(このステージをバイパス)"
      onclick={(e) => {
        e.stopPropagation()
        app.toggleMute(i)
      }}>Mute</button>
    <button
      class="adv-btn adv-del"
      title="削除"
      onclick={(e) => {
        e.stopPropagation()
        app.removeStage(i)
      }}><i class="fa-solid fa-xmark"></i></button>
  </div>
</div>
