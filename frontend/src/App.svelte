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
  import { buildPreset, parsePreset, presetToJson } from '$lib/data/preset'
  import { downloadBlob, downloadText, readTextFile, sanitizeFilename } from '$lib/data/file-io'
  import { copyShareUrl } from '$lib/data/share-link'
  import { WavetablePlayer } from '$lib/data/player'
  import { buildPngPixels, buildWavBytes } from '$lib/logic/serum-export'
  import type { Frame } from '$lib/types'

  let playing = $state(false)
  let presetFile: HTMLInputElement

  // Plain snapshot of the live params, kept fresh by an effect. The audio
  // callback must NOT read Svelte reactive values ($state/$derived) directly.
  const live = { table: [] as Frame[], freqHz: 65.41, scanHz: 0, pos: 0 }
  $effect(() => {
    live.table = app.wavetable?.table ?? []
    live.freqHz = app.noteHz
    live.scanHz = app.scan === 'off' ? 0 : parseFloat(app.scan)
    live.pos = app.pos
  })

  const player = new WavetablePlayer({
    getTable: () => live.table,
    getFreqHz: () => live.freqHz,
    getScanHz: () => live.scanHz,
    getPos: () => live.pos,
    onScanPos: (p) => {
      app.pos = p
    },
  })

  function togglePlay() {
    if (playing) player.stop()
    else player.start()
    playing = player.isPlaying
  }

  function savePreset() {
    const p = buildPreset(app.presetName, app.canonicalBase, app.chain)
    const fname = (sanitizeFilename(app.presetName) || 'formula-lab-preset') + '.formula.json'
    downloadText(presetToJson(p), fname)
  }

  async function onLoadPreset(e: Event) {
    const input = e.currentTarget as HTMLInputElement
    const file = input.files?.[0]
    if (file) {
      const p = parsePreset(await readTextFile(file))
      if (p) {
        app.base = p.base
        app.chain = p.chain
        if (p.name) app.presetName = p.name
        app.editTarget = { kind: 'base' }
        app.persist()
      }
    }
    input.value = ''
  }

  async function sharePreset() {
    await copyShareUrl(buildPreset(app.presetName, app.canonicalBase, app.chain))
  }

  function exportWav() {
    const wt = app.wavetable
    if (!wt) return
    downloadBlob(buildWavBytes(wt.table), 'formulalab-wavetable.wav', 'audio/wav')
  }

  function exportPng() {
    const wt = app.wavetable
    if (!wt) return
    const px = buildPngPixels(wt.table)
    const cv = document.createElement('canvas')
    cv.width = px.width
    cv.height = px.height
    const g = cv.getContext('2d')
    if (!g) return
    const img = g.createImageData(px.width, px.height)
    img.data.set(px.data)
    g.putImageData(img, 0, 0)
    cv.toBlob((b) => {
      if (!b) return
      const a = document.createElement('a')
      a.href = URL.createObjectURL(b)
      a.download = 'formulalab-wavetable.png'
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 5000)
    }, 'image/png')
  }

  // keep the WT position within the current frame count
  $effect(() => {
    if (app.pos > app.frameCount - 1) app.pos = app.frameCount - 1
  })

  onMount(() => app.init())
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
        <button class="btn icon-btn" title="Base/Chain を JSON に保存" onclick={savePreset}><i class="fa-solid fa-download"></i></button>
        <button class="btn icon-btn" title="JSON から読み込み" onclick={() => presetFile.click()}><i class="fa-solid fa-upload"></i></button>
        <button class="btn icon-btn" title="共有URLをコピー" onclick={sharePreset}><i class="fa-solid fa-link"></i></button>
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
        <div class="ctl">
          <label for="scan">Scan</label>
          <select id="scan" bind:value={app.scan}>
            <option value="off">Off (slider)</option>
            <option value="1">LFO 1 Hz</option>
            <option value="3">LFO 3 Hz</option>
            <option value="6">LFO 6 Hz</option>
          </select>
        </div>
        <button class="btn primary" id="play" onclick={togglePlay}>{playing ? '■ Stop' : '▶ Play'}</button>
      </div>
    </div>
    <div class="controls-section export-section">
      <span class="section-title">Export to Serum</span>
      <div class="controls-row">
        <button class="btn" onclick={exportWav}>⬇ .wav (Serum)</button>
        <button class="btn" onclick={exportPng}>⬇ .png (Serum Image)</button>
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
