<script lang="ts">
  import { app } from '$lib/state.svelte'
  import { VARS } from '$lib/logic/formula/language'
  import type { EditTarget } from '$lib/types'
  import Editor from './Editor.svelte'

  const isBaseOpen = $derived(app.editTarget.kind === 'base')
  function isStageOpen(i: number) {
    return app.editTarget.kind === 'stage' && app.editTarget.i === i
  }
  function select(t: EditTarget) {
    app.editTarget = t
  }

  // grip-only drag + drop reordering. `draggable` is toggled imperatively on
  // grip mousedown (a reactive attribute updates too late for the native drag).
  let dragIndex = $state(-1)
  let dropTarget = $state<{ i: number; after: boolean } | null>(null)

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
  function onDragOver(e: DragEvent, i: number) {
    if (dragIndex < 0 || dragIndex === i) return
    e.preventDefault()
    const row = e.currentTarget as HTMLElement
    const after = e.clientY - row.getBoundingClientRect().top > row.offsetHeight / 2
    dropTarget = { i, after }
  }
  function onDrop(i: number) {
    if (dragIndex >= 0 && dropTarget) {
      let to = dropTarget.after ? dropTarget.i + 1 : dropTarget.i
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
    dropTarget = null
  }

  const charCount = $derived(app.canonicalBase.trim().length)
  const activeStages = $derived(app.chain.filter((s) => !s.isMuted && s.src.trim()).length)
  const modeHtml = $derived.by(() => {
    const wt = app.wavetable
    if (!wt) return ''
    const base = wt.isSpectral
      ? 'Base: <b>Spectral(加算合成)</b> — q により倍音振幅を直接指定(FFTビン 1–512)'
      : 'Base: <b>Time(波形描画)</b> — x / w により1サイクル波形を直接プロット'
    return base + (activeStages ? ` / Chain: <b>${activeStages} stage${activeStages > 1 ? 's' : ''}</b>` : '')
  })

  function phFor(type: 'filter' | 'phaser') {
    return type === 'filter' ? '例: sin(in*pi*(1+2*y))' : '例: .005*p^2'
  }
</script>

<div class="formula-card signal-card">
  <div class="switch-bar">
    <span class="section-title">Base — f(x) / A(q)</span>
    <span class="ms-hint" style="opacity:.7">クリックでエディタが開く</span>
  </div>

  <div class="summary-row" class:open={isBaseOpen}>
    <span class="row-lead"><span class="summary-badge base">Base</span></span>
    <Editor
      value={app.base}
      vars={VARS}
      isOpen={isBaseOpen}
      placeholder="式が空です"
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

  <div id="chainList" class="chain-list">
    {#if !app.chain.length}
      <div class="chain-empty">ステージなし — Base波形がそのまま出力されます。</div>
    {:else}
      <div class="chain-conn"><i class="fa-solid fa-arrow-down"></i><span class="chain-conn-label">Base</span></div>
      {#each app.chain as stage, i (i)}
        <div
          class="summary-row"
          class:open={isStageOpen(i)}
          class:muted={stage.isMuted}
          class:dragging={dragIndex === i}
          class:drop-before={dropTarget?.i === i && !dropTarget.after}
          class:drop-after={dropTarget?.i === i && dropTarget.after}
          data-idx={i}
          role="listitem"
          ondragstart={(e) => onDragStart(e, i)}
          ondragover={(e) => onDragOver(e, i)}
          ondrop={() => onDrop(i)}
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
            <span class="summary-badge {stage.type === 'filter' ? 'filter' : 'phase'}">
              {stage.type === 'filter' ? 'Filter' : 'Phase'}
            </span>
          </span>
          <Editor
            value={stage.src}
            vars={app.varsForStage(stage.type)}
            isOpen={isStageOpen(i)}
            placeholder={phFor(stage.type)}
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
    {/if}
  </div>

  <div class="chain-add-row">
    <button class="chip-add filter" title="Filterステージを追加" onclick={() => app.addStage('filter')}>+ Filter</button>
    <button class="chip-add phase" title="Phaseステージを追加" onclick={() => app.addStage('phaser')}>+ Phase</button>
  </div>

  <div style="display:flex;gap:12px;align-items:baseline;margin-top:10px">
    <div id="err" style="flex:1;color:#ff7a9a;font-family:var(--mono);font-size:12px">{app.error}</div>
  </div>
  <div id="modebadge">{@html modeHtml}</div>
</div>
