<script lang="ts">
  import { onMount } from 'svelte'
  import { app } from '$lib/state.svelte'
  import Editor from '$lib/components/Editor.svelte'
  import Legend from '$lib/components/Legend.svelte'
  import PhaseView from '$lib/components/PhaseView.svelte'
  import SignalCard from '$lib/components/SignalCard.svelte'
  import SnippetModal from '$lib/components/SnippetModal.svelte'
  import SpectrumView from '$lib/components/SpectrumView.svelte'
  import TableView from '$lib/components/TableView.svelte'
  import WaveView from '$lib/components/WaveView.svelte'
  import { WavetablePlayer } from '$lib/data/player.svelte'
  import { loadPreset, savePreset, sharePreset } from '$lib/services/preset'
  import { exportWavetablePng, exportWavetableWav } from '$lib/services/wavetable-export'
  import type { Frame } from '$lib/types'

  let presetFile: HTMLInputElement

  const EMPTY_TABLE: Frame[] = []
  const player = new WavetablePlayer({
    getTable: () => app.wavetable?.table ?? EMPTY_TABLE,
    getFreqHz: () => app.noteHz,
    getPos: () => app.pos,
  })

  function onSavePreset() {
    savePreset(app.presetName, app.canonicalBase, app.chain)
  }

  async function onLoadPreset(e: Event) {
    const input = e.currentTarget as HTMLInputElement
    const file = input.files?.[0]
    if (file) {
      const preset = await loadPreset(file)
      if (preset) {
        app.base = preset.base
        app.chain = preset.chain
        app.presetName = preset.name
        app.editTarget = { kind: 'base' }
        app.persist()
      }
    }
    input.value = ''
  }

  async function onSharePreset() {
    await sharePreset(app.presetName, app.canonicalBase, app.chain)
  }

  function onExportWav() {
    if (app.wavetable) exportWavetableWav(app.wavetable.table)
  }

  function onExportPng() {
    if (app.wavetable) void exportWavetablePng(app.wavetable.table)
  }

  // keep the WT position within the current frame count
  $effect(() => {
    if (app.pos > app.frameCount - 1) app.pos = app.frameCount - 1
  })

  // push params/table to the audio thread whenever they change
  $effect(() => player.sync())

  onMount(() => {
    app.init()
    // failures surface through player.status next to the Play button
    player.preload().catch(() => {})
  })
</script>

<div class="wrap">
  <header>
    <div class="header-top">
      <div class="header-title">
        <h1>FORMULA <span class="grad">LAB</span></h1>
        <span class="sub">Spectral / Additive Wavetable Editor · Serum 2 formula互換</span>
      </div>
      <button class="btn" id="snippetsBtn" title="スニペット辞典を開く" onclick={() => (app.showSnippets = true)}><i class="fa-solid fa-book"></i> Snippets</button>
    </div>
    <div class="header-bar">
      <input
        type="text"
        id="presetName"
        class="preset-name"
        placeholder="preset name"
        spellcheck="false"
        autocomplete="off"
        bind:value={app.presetName}
      />
      <div class="header-actions">
        <button class="btn icon-btn" title="Base/Chain を JSON に保存" onclick={onSavePreset}><i class="fa-solid fa-download"></i></button>
        <button class="btn icon-btn" title="JSON から読み込み" onclick={() => presetFile.click()}><i class="fa-solid fa-upload"></i></button>
        <button class="btn icon-btn" title="共有URLをコピー" onclick={onSharePreset}><i class="fa-solid fa-link"></i></button>
        <input bind:this={presetFile} type="file" accept="application/json,.json" style="display:none" onchange={onLoadPreset} />
        <span class="header-sep"></span>
        <button class="btn icon-btn" title="乱数シードを変更" onclick={() => app.reseed()}><i class="fa-solid fa-dice"></i></button>
        <button class="btn primary" title="式を再評価" onclick={() => app.persist()}>Refresh ↵</button>
      </div>
    </div>
  </header>

  <div class="workbench">
    <SignalCard />
    <div class="formula-card editor-card">
      <Editor />
    </div>
  </div>

  <div class="grid">
    <div class="panel">
      <WaveView />
      <TableView />
    </div>
    <div class="panel">
      <SpectrumView />
      <PhaseView />
      <Legend />
    </div>
  </div>

  <div class="controls">
    <div class="controls-section">
      <span class="section-title">Preview</span>
      <div class="controls-row playback-row">
        <div class="ctl posrow">
          <label for="pos">WT Position <span id="posval">frame {app.pos}</span></label>
          <input type="range" id="pos" min="0" max={app.frameCount - 1} step="1" bind:value={app.pos} />
        </div>
        <div class="ctl">
          <label for="frames">Frames <span id="framecountlbl">× 2048</span></label>
          <select id="frames" bind:value={app.frameCount}>
            <option value={1}>1</option>
            <option value={16}>16</option>
            <option value={64}>64</option>
            <option value={128}>128</option>
            <option value={256}>256</option>
          </select>
        </div>
        <div class="ctl">
          <label for="note">Note</label>
          <select id="note" bind:value={app.noteHz}>
            <option value={32.7}>C1</option>
            <option value={65.41}>C2</option>
            <option value={98.0}>G2</option>
            <option value={130.81}>C3</option>
            <option value={261.63}>C4</option>
          </select>
        </div>
        <button class="btn primary" id="play" onclick={() => player.toggle()}
          >{player.isPlaying ? '■ Stop' : '▶ Play'}</button
        >
        {#if player.status}<span class="audio-status">{player.status}</span>{/if}
      </div>
    </div>
    <div class="controls-section export-section">
      <span class="section-title">Export to Serum</span>
      <div class="controls-row">
        <button class="btn" onclick={onExportWav}>⬇ .wav (Serum)</button>
        <button class="btn" onclick={onExportPng}>⬇ .png (Serum Image)</button>
      </div>
    </div>
  </div>

  <footer>
    <b style="color:var(--dim)">変数:</b> <code>x</code>(-1..1, 波形位置) <code>w</code>(0..1) <code>y</code>(0..1, フレーム) <code>z</code>(-1..1, フレーム) <code>q</code>(倍音番号 — 含めるとFFT/加算モード) <code>p</code>(倍音番号 — Phase式用) <code>in</code>(入力波形サンプル — Filter式用)<br />
    <b style="color:var(--dim)">Serum検証済みの共通構文:</b> <code>sin cos tan asin acos atan sinh cosh tanh asinh acosh atanh log2 log10 log(=底10) ln(=底e) exp sqrt abs sign rint min max sum avg pow rand() rrnd() pi e + - * / % ^ &lt; &gt; == != &amp;&amp; || ?:</code><br />
    <b style="color:var(--dim)">Filter式(Chain):</b> 前段の波形を <code>in</code> として受け取り変形します。<b>q を含めない場合は時間領域</b>(in=サンプル値。例: <code>sin(in*pi)</code>)、<b>q を含めるとFFTビン領域</b>(in=その倍音の振幅。例: <code>(q%8==3)?in:0</code>)。<br />
    <b style="color:var(--dim)">Phase式(Chain):</b> 前段の各倍音位相に φ(p) を<b>加算</b>します。<code>in</code> はその倍音の既存位相(サイクル, 0..1)を返すため、<code>0-in</code> で位相リセットも表現できます。<b>単位はサイクル(1 = 2π = 360°)</b>。<br />
    <b style="color:#ffb05c">注意:</b> Serum側のFormula入力欄には文字数上限があります。長い式は .png / .wav エクスポート経由でSerumへ持ち込んでください(本ツール側の式長は無制限)。書き出した .wav はSerum独自の <code>clm</code> チャンク(フレーム長2048)を含むため、Serum 2のオシレータへ直接ドラッグ&ドロップすればウェーブテーブルとして認識されます。
  </footer>
</div>

<SnippetModal />
