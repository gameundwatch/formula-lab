<script lang="ts">
  import { app } from '$lib/state.svelte'
  import type { EditTarget, FormulaSpace } from '$lib/types'
  import Editor from './Editor.svelte'

  // The badge is the row's space, shown and (for stages) cycled — ADR-0004.
  const SPACE_LABEL: Record<FormulaSpace, string> = {
    wave: 'Wave',
    spectrum: 'Spectrum',
    phase: 'Phase',
  }

  const isBaseOpen = $derived(app.editTarget.kind === 'base')
  function isStageOpen(i: number) {
    return app.editTarget.kind === 'stage' && app.editTarget.i === i
  }
  function select(t: EditTarget) {
    app.editTarget = t
  }

  // grip-only drag + drop reordering. `draggable` is toggled imperatively on
  // grip mousedown (a reactive attribute updates too late for the native drag).
  // The drop target is the WHOLE list, never the individual row: the connector
  // arrows between rows are exactly where one aims to insert, and as per-row
  // targets they were dead zones that swallowed the drop.
  let dragIndex = $state(-1)
  let insertAt = $state(-1) // gap index; 0 = above the first row, n = below the last

  function rowOf(e: Event): HTMLElement | null {
    return (e.currentTarget as HTMLElement).closest('.summary-row')
  }
  function gripDown(e: MouseEvent) {
    const row = rowOf(e)
    if (row) row.draggable = true
  }
  function gripUp(e: MouseEvent) {
    const row = rowOf(e)
    if (row) row.draggable = false
  }
  function onDragStart(e: DragEvent, i: number) {
    dragIndex = i
    e.dataTransfer?.setData('text/plain', String(i))
    if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move'
  }
  /** The gap nearest a pointer Y, from the row midpoints. */
  function gapAt(list: HTMLElement, clientY: number): number {
    const rows = list.querySelectorAll('.summary-row')
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i].getBoundingClientRect()
      if (clientY < r.top + r.height / 2) return i
    }
    return rows.length
  }
  function onDragOver(e: DragEvent) {
    if (dragIndex < 0) return
    e.preventDefault() // every pixel of the list accepts the drop
    insertAt = gapAt(e.currentTarget as HTMLElement, e.clientY)
  }
  function onDrop(e: DragEvent) {
    e.preventDefault()
    if (dragIndex >= 0 && insertAt >= 0) {
      let to = insertAt
      if (dragIndex < to) to--
      app.moveStage(dragIndex, to)
    }
    onDragEnd()
  }
  function onDragEnd(e?: Event) {
    if (e) {
      const row = e.currentTarget as HTMLElement
      row.draggable = false
    }
    dragIndex = -1
    insertAt = -1
  }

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
      onopen={() => select({ kind: 'base' })}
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

  <div id="chainList" class="chain-list" ondragover={onDragOver} ondrop={onDrop} role="list">
    {#if !app.chain.length}
      <div class="chain-empty">ステージなし — Base波形がそのまま出力されます。</div>
    {:else}
      <div class="chain-conn"><i class="fa-solid fa-arrow-down"></i><span class="chain-conn-label">Base</span></div>
      <!-- keyed by the stage itself, not its index: the Editor keeps the formula
           in local state (ADR-0003), so a reordered row has to carry its own
           component with it rather than be handed the next stage's src. -->
      {#each app.chain as stage, i (stage)}
        {#if insertAt === i}<div class="drop-skeleton"><span></span><span></span><span></span></div>{/if}
        <div
          class="summary-row"
          class:open={isStageOpen(i)}
          class:muted={stage.isMuted}
          class:dragging={dragIndex === i}
          data-idx={i}
          role="listitem"
          ondragstart={(e) => onDragStart(e, i)}
          ondragend={onDragEnd}
        >
          <span class="row-lead">
            <span
              class="drag-handle"
              title="ドラッグで並べ替え"
              role="button"
              tabindex="-1"
              onmousedown={gripDown}
              onmouseup={gripUp}><i class="fa-solid fa-grip-vertical"></i></span>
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
            isOpen={isStageOpen(i)}
            oninput={(v) => app.setStageSrc(i, v)}
            onopen={() => select({ kind: 'stage', i })}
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
        <div class="chain-conn"><i class="fa-solid fa-arrow-down"></i>{#if i === app.chain.length - 1}<span class="chain-conn-label">Out</span>{/if}</div>
      {/each}
      {#if insertAt === app.chain.length}<div class="drop-skeleton"><span></span><span></span><span></span></div>{/if}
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
