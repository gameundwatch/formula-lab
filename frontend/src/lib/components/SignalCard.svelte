<script lang="ts">
  import { DragDropProvider } from '@dnd-kit/svelte'
  import { Accessibility } from '@dnd-kit/dom'
  import type { DragEndEvent, DragOverEvent, DragStartEvent } from '@dnd-kit/dom'
  import type { ComponentProps } from 'svelte'
  import { app } from '$lib/state.svelte'
  import Editor from './Editor.svelte'
  import ChainRow, { SPACE_LABEL, stageId } from './ChainRow.svelte'

  const isBaseOpen = $derived(app.editTarget.kind === 'base')
  function isStageOpen(i: number) {
    return app.editTarget.kind === 'stage' && app.editTarget.i === i
  }

  // Reordering runs on dnd-kit (ADR-0005): rows shift live while dragging, and
  // the same wiring gives keyboard reordering (Space + arrows) for free.
  type Provider = ComponentProps<typeof DragDropProvider>

  function indexOfId(id: unknown): number {
    return app.chain.findIndex((s) => stageId(s) === id)
  }
  let pickedUpFrom = -1 // where the dragged stage started, to undo a cancel

  const onDragStart: Provider['onDragStart'] = ({ operation }) => {
    pickedUpFrom = indexOfId(operation.source?.id)
    app.editTarget = { kind: 'none' } // an open row is too tall to drag
  }
  const onDragOver: Provider['onDragOver'] = ({ operation: { source, target } }) => {
    const from = indexOfId(source?.id)
    const to = indexOfId(target?.id)
    if (from >= 0 && to >= 0 && from !== to) app.moveStage(from, to)
  }
  const onDragEnd: Provider['onDragEnd'] = ({ operation, canceled }) => {
    if (canceled) {
      const now = indexOfId(operation.source?.id)
      if (now >= 0 && pickedUpFrom >= 0) app.moveStage(now, pickedUpFrom)
    }
    pickedUpFrom = -1
  }

  // The default announcements read the internal sortable id aloud. English on
  // purpose: v0.5.0 drops the Japanese from the UI (ADR-0005).
  function at(id: unknown): string | undefined {
    const i = indexOfId(id)
    if (i < 0) return undefined
    return `${SPACE_LABEL[app.chain[i].type]} stage, position ${i + 1} of ${app.chain.length}`
  }
  const plugins: Provider['plugins'] = (defaults) =>
    defaults.map((p) =>
      p === Accessibility
        ? Accessibility.configure({
            announcements: {
              dragstart: ({ operation }: DragStartEvent) => {
                const where = at(operation.source?.id)
                return where && `Picked up ${where}.`
              },
              dragover: ({ operation }: DragOverEvent) => {
                const where = at(operation.source?.id)
                return where && `Moved to ${where}.`
              },
              dragend: ({ operation, canceled }: DragEndEvent) => {
                const where = at(operation.source?.id)
                if (!where) return undefined
                return canceled ? `Reorder cancelled. Back to ${where}.` : `Dropped at ${where}.`
              },
            },
          })
        : p,
    )

  const charCount = $derived(app.canonicalBase.trim().length)
</script>

<div class="formula-card signal-card">
  <div class="switch-bar">
    <span class="section-title">Base — f(x) / A(q)</span>
    <span class="ms-hint" style="opacity:.7">クリックでエディタが開く</span>
  </div>

  <div class="summary-row" class:open={isBaseOpen}>
    <span class="row-lead">
      <span class="summary-badge space-{app.baseSpace}" title="Base の変数空間(式から判別)">Base</span>
    </span>
    <Editor
      value={app.base}
      vars={app.varsFor(app.baseSpace, true)}
      space={app.baseSpace}
      isOpen={isBaseOpen}
      oninput={(v) => app.setBaseSrc(v)}
      onopen={() => {
        app.editTarget = { kind: 'base' }
      }}
    />
    <span
      class="charcount-overlay"
      style={charCount > 100 ? 'color:#ffb05c' : ''}
      title="Serum Formula欄に直貼りするBase式の文字数">{charCount} chars</span>
  </div>

  <div class="card-sep"></div>

  <div class="switch-bar">
    <span class="section-title">Chain</span>
    <span class="ms-hint" style="opacity:.7">Filter式 / Phase式 を順に適用 · グリップをドラッグで並べ替え</span>
  </div>

  <div id="chainList" class="chain-list" role="list">
    {#if !app.chain.length}
      <div class="chain-empty">ステージなし — Base波形がそのまま出力されます。</div>
    {:else}
      <div class="chain-conn"><i class="fa-solid fa-arrow-down"></i><span class="chain-conn-label">Base</span></div>
      <!-- keyed by the stage itself, not its index: the Editor keeps the formula
           in local state (ADR-0003), so a reordered row has to carry its own
           component with it rather than be handed the next stage's src. -->
      <DragDropProvider {plugins} {onDragStart} {onDragOver} {onDragEnd}>
        {#each app.chain as stage, i (stage)}
          <ChainRow {stage} {i} isOpen={isStageOpen(i)} />
          <div class="chain-conn"><i class="fa-solid fa-arrow-down"></i>{#if i === app.chain.length - 1}<span class="chain-conn-label">Out</span>{/if}</div>
        {/each}
      </DragDropProvider>
    {/if}
  </div>

  <button class="ghost-row" title="段を追加(空間は書いた式が決める)" onclick={() => app.addStage()}>
    <span class="summary-badge ghost">+ Stage</span>
    <span class="ghost-field"></span>
  </button>

  <div style="display:flex;gap:12px;align-items:baseline;margin-top:10px">
    <div id="err" style="flex:1;color:#ff7a9a;font-family:var(--mono);font-size:12px">{app.error}</div>
  </div>
</div>
