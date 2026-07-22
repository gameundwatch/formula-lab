<script lang="ts">
  import { app } from '$lib/state.svelte'
  import { highlightCode } from '$lib/logic/format'

  const isBaseSel = $derived(app.editTarget.kind === 'base')
  function selStage(i: number) {
    return app.editTarget.kind === 'stage' && app.editTarget.i === i
  }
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
      <pre class="summary-code">{@html highlightCode(app.base)}</pre>
    </div>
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
        data-idx={i}
        role="button"
        tabindex="0"
        onclick={() => (app.editTarget = { kind: 'stage', i })}
        onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && (app.editTarget = { kind: 'stage', i })}
      >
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
</div>
