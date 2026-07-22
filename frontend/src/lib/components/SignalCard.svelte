<script lang="ts">
  import { app } from '$lib/state.svelte'
  import { highlightCode } from '$lib/logic/format'

  const isBaseSel = $derived(app.editTarget.kind === 'base')
  function selStage(i: number) {
    return app.editTarget.kind === 'stage' && app.editTarget.i === i
  }

  // drag & drop reordering
  let dragIndex = $state(-1)
  let dropTarget = $state<{ i: number; after: boolean } | null>(null)

  function onDragStart(e: DragEvent, i: number) {
    dragIndex = i
    e.dataTransfer?.setData('text/plain', String(i))
    if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move'
  }
  function onDragOver(e: DragEvent, i: number) {
    e.preventDefault()
    const row = e.currentTarget as HTMLElement
    const after = e.clientY - row.getBoundingClientRect().top > row.offsetHeight / 2
    dropTarget = { i, after }
  }
  function onDrop(i: number) {
    if (dragIndex < 0 || !dropTarget) return
    let to = dropTarget.after ? dropTarget.i + 1 : dropTarget.i
    if (dragIndex < to) to--
    app.moveStage(dragIndex, to)
    dragIndex = -1
    dropTarget = null
  }
  function onDragEnd() {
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
</script>

<div class="formula-card signal-card">
  <div class="switch-bar">
    <span class="section-title">Base — f(x) / A(q)</span>
    <span class="ms-hint" style="opacity:.7">クリックで Editor に開く</span>
  </div>

  <div
    class="summary-row"
    class:sel={isBaseSel}
    role="button"
    tabindex="0"
    title="Editor で編集"
    onclick={() => (app.editTarget = { kind: 'base' })}
    onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && (app.editTarget = { kind: 'base' })}
  >
    <span class="summary-badge base">Base</span>
    <div class="summary-input">
      <pre class="summary-code">{@html highlightCode(app.canonicalBase)}</pre>
    </div>
    <span
      class="charcount-overlay"
      style={charCount > 100 ? 'color:#ffb05c' : ''}
      title="Serum Formula欄に直貼りするBase式の文字数">{charCount} chars</span>
  </div>

  <div class="card-sep"></div>

  <div class="switch-bar">
    <span class="section-title">Chain</span>
    <span class="ms-hint" style="opacity:.7">Filter式 / Phase式 を順に適用</span>
  </div>

  <div id="chainList" class="chain-list">
    {#each app.chain as stage, i (i)}
      <div
        class="summary-row"
        class:sel={selStage(i)}
        class:muted={stage.isMuted}
        class:dragging={dragIndex === i}
        class:drop-before={dropTarget?.i === i && !dropTarget.after}
        class:drop-after={dropTarget?.i === i && dropTarget.after}
        data-idx={i}
        role="button"
        tabindex="0"
        draggable="true"
        ondragstart={(e) => onDragStart(e, i)}
        ondragover={(e) => onDragOver(e, i)}
        ondrop={() => onDrop(i)}
        ondragend={onDragEnd}
        onclick={() => (app.editTarget = { kind: 'stage', i })}
        onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && (app.editTarget = { kind: 'stage', i })}
      >
        <span class="drag-handle" title="ドラッグで並べ替え"><i class="fa-solid fa-grip-vertical"></i></span>
        <span class="summary-badge {stage.type === 'filter' ? 'filter' : 'phase'}">
          {stage.type === 'filter' ? 'Filter' : 'Phase'}
        </span>
        <div class="summary-input">
          <pre class="summary-code">{@html highlightCode(stage.src)}</pre>
        </div>
        <div class="chain-ops">
          <button
            class="adv-btn adv-op mute"
            class:on-mute={stage.isMuted}
            title="ミュート"
            onclick={(e) => {
              e.stopPropagation()
              app.toggleMute(i)
            }}>MUTE</button>
          <button
            class="adv-btn adv-del"
            title="削除"
            onclick={(e) => {
              e.stopPropagation()
              app.removeStage(i)
            }}>✕</button>
        </div>
      </div>
    {/each}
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
