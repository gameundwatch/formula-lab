# Analysis (phase1-analysis)

## Target (analysis_target)
`origin/formula_lab.html`(作業コピー `.h2p/source/formula_lab.html`)。
単一の HTML ファイル 1 枚で 1 つのアプリを構成する。他に HTML はなく、選択の
余地はない(単一ページアプリ)。全体 2700 行。構成は次の 3 ブロック:
- `<style>` … 11–316 行(インライン CSS)
- `<body>` マークアップ … 318–479 行
- `<script>` … 480–2698 行(バニラ JS、外部 JS ライブラリ読み込みなし)

アプリの内容:「Formula Lab — Wavetable Editor for Serum 2」。数式を入力すると
波形テーブル(64フレーム等)を生成し、可視化・試聴・Serum 用ファイル
(.wav / .png)にエクスポートするツール。

---

## Observation / Inventory

### (a) DOM structure and UI elements
主要リージョン(`<body>` 318–479):
- **header**(320–340): タイトル「FORMULA LAB」、`#snippetsBtn`、プリセット名
  入力 `#presetName`、アクション群(`#presetSave` 保存 / `#presetLoad` 読込 /
  `#presetShare` 共有URL / `#presetImportFile` 隠しfile input / `#reseed` /
  `#refreshBtn`)。
- **workbench**(343–385): 左に signal カード、右に Editor カード。
  - signal-card: Base 数式(`#baseSummary` サマリ行 + 隠し `#formula` textarea
    + 隠し `#fhi`)、Chain(`#chainList` にステージ動的生成、
    `#addFilterStage` / `#addPhaseStage` で追加)、`#err`、`#modebadge`。
  - editor-card: `#editTarget`、`#advLayers`(構造ビュー=編集面)。
- **grid**(387–408): 4 つの `<canvas>` — `#wave`(現フレーム波形)、
  `#table3d`(全フレーム俯瞰)、`#spec`(スペクトル、`#zoom` セレクト付き)、
  `#phasec`(位相)、`#legend`。
- **controls**(410–445): Preview(`#pos` レンジ、`#frames`・`#note`・`#scan`
  セレクト、`#play`)、Export(`#export` .wav / `#exportpng` .png)。
- **footer**(447–459): 変数・構文リファレンスの説明テキスト(静的)。
- **snippetsModal**(463–478): スニペット辞典モーダル(Export/Import/Close、
  本文 `#snippetsBody` は JS で動的生成)。

**繰り返し構造(コンポーネント化の証拠)**:
- **Chain ステージ行**: `#chainList` 内に `makeStageUI(stage, idx)`
  (2195–)で同形の行を CHAIN 配列の要素数だけ動的生成。行は
  サマリ入力 + mute/delete 操作 + ドラッグ&ドロップ並べ替えを持つ。
  現状ハンドコピーではなく既に関数化されているが、「同形の反復 UI」である。
- **スニペット辞典の行**: `renderSnippetsModal()`(2490–)がユーザースニペット
  配列から同形の行(編集/削除ボタン付き)を反復生成。
- **オートコンプリートのポップアップ項目**: `attachAutocomplete`(1391–)が
  候補配列から反復生成。
- **Editor の構造ビュー行 / インデントガイド**: `makeEditor`(1624–)。

### (b) Behavior and events
- `addEventListener`: 39 箇所。インライン `onclick=` 属性: **24 箇所**
  (ただし全て `<style>` 内やドキュメント説明ではなく、JS 側で
  `element.onclick = fn` として代入するプロパティ設定。HTML 属性としての
  `onclick=""` は body マークアップには存在しない — すべて script 末尾の
  配線ブロックでの代入)。
- 主なイベント配線(script 2330–2696):
  - `#addFilterStage` / `#addPhaseStage` → `addStage(type)`(CHAIN に push、
    UI 再構築、保存)。
  - `#refreshBtn` → `refreshActive()`(再評価・全ビュー更新)。
  - `#reseed` → SEED をランダム化して `render()`。
  - `#presetSave` → `exportPreset()`、`#presetShare` → `sharePreset()`、
    `#presetLoad` → file input クリック → `parsePreset` → `applyPreset`。
  - `#zoom` → `redraw`、`#frames` → `render`、`#pos` → `redraw`。
  - `#export` → `exportWav()`、`#exportpng` → `exportPng()`。
  - `#play` → playing トグル、`startAudio()` / `stopAudio()`。
  - `window resize` → `redraw`。
  - キーボード: Editor 内 keydown(Tab インデント、Shift+Alt+F 整形 等、
    1722–)、Alt キーで数値スクラブ有効化(1573–1574)、Esc でモーダル閉じ
    (2580)。
  - Chain 行: dragstart/dragover/dragleave/drop で並べ替え(2249–2265)。
- DOM 操作: 表示/非表示(モーダル `style.display`)、行の追加/削除/並べ替え、
  Canvas 描画、ハイライト HTML の差し替え、サマリコードのテキスト書き換え。

### (c) Values that change as state
グローバル変数(script トップレベル)に保持された可変状態:
- `table, spectra, phases, isSpectral, frameCount`(730): 生成結果の波形データ。
- `SEED`(691): 乱数シード(`#reseed` で変更)。
- `AMP`(1994/2079): Base エディタインスタンス(makeEditor の産物)。
- `CHAIN`(2087): Chain ステージ配列。要素の形は
  `{type:'filter'|'phase', src:string, mute:boolean}`(2331)。
- `SEL`(2092): 現在 Editor が開いている対象 `{kind:'base'}` または
  `{kind:'stage', i}`。
- オーディオ状態 `ac, node, playing`(1128)、`phase, scanPhase`(1129)。
- `userSnippets`(1310)、`ALL_COMP / COMPLETIONS`(補完候補、1259/1385)、
  `snipEditIndex`(モーダル編集中インデックス)。
- 状態は主に**グローバル変数と DOM(input.value、textarea)に分散保持**。
  一部は data 属性や DOM 自体(canvas の dataset 高さスナップショット 910–)
  にも保持。

### (d) Navigation and view switching
- ルーティングやページ遷移は**なし**(単一ページ)。
- 「画面が変わる」要素:
  - **スニペットモーダル**の開閉(`display:flex`/`none`、2576–2580)。
  - **Editor の対象切り替え**: Base サマリ行や Chain 行のクリックで
    `selectTarget()` が Editor に別の数式を開く(view 切り替えに相当、
    2111–2114)。
  - **モーダル内フォーム**の一覧/追加/編集ビュー切り替え
    (`snipEditIndex` により `renderSnippetsModal` が描き分け)。
- URL ハッシュを状態運搬に使用: `#p=<base64url>` に Base/Chain を埋め込み、
  `history.replaceState`(2402)で共有 URL 化、起動時に `presetFromHash()`
  (2422)で復元。ルーターではなく「共有リンク」用途。

### (e) Styling
- スタイル保持: すべて単一の `<style>` ブロック(11–316)。外部 CSS なし、
  インライン `style=""` 属性は一部の微調整に散在(header の margin 等)。
- **デザイントークンの変数化**: `:root` に CSS カスタムプロパティが定義済み
  (12–17): `--bg, --panel, --panel2, --line, --text, --dim, --faint,
  --vio, --vio-soft, --pink` および font 変数 `--mono, --body, --disp`。
  色・フォントは概ね変数化されている。
- 一方で**ハードコード値も混在**: canvas 背景 `#0b0a12`(251, 390 付近)、
  グラデーション `#ff5cd0,#7c5cff,#4cc9f0`(h1 .grad)、
  アクセント色 `#ffd9a0` `#ffb05c`(footer 注意書き)、スペーシング
  (px 直値)は多数ハードコード。
- レスポンシブ: `clamp()` によるフォント可変、`max-width:1060px` の中央寄せ、
  `flex-wrap` を使用。ブレークポイント(`@media`)の有無は未確認(要 Phase 精査、
  ただし Phase 1 の範囲外の判断はしない)。

### (f) External dependencies and backend-demand traces ★
**外部依存(CDN)**:
- **Google Fonts**(7–8): Unbounded / Space Grotesk / JetBrains Mono。
- **Font Awesome 6.5.2**(9–10、cdnjs 経由): アイコン。CSS のみ。
- **JS フレームワーク/ライブラリの CDN 読み込みは一切なし**。React/Vue/
  Tailwind 等なし。JS は完全にバニラ(自作パーサ・FFT・描画・オーディオ)。

**ブラウザ API 依存**:
- **Web Audio API**: `AudioContext` + `createScriptProcessor(2048,1,1)`
  でリアルタイム試聴(1132–1164)。※ScriptProcessorNode は非推奨 API
  (事実として記録、判断は後 Phase)。
- **Canvas 2D**: 4 つの canvas に手書き描画。`table3d` は 3D 投影を自前実装。
- **File / Blob / URL.createObjectURL**: .wav/.png/JSON のダウンロード生成。
- **FileReader**: プリセット/スニペット JSON のインポート。
- **navigator.clipboard**: 共有 URL のコピー(2406、失敗時フォールバックあり)。
- **history.replaceState / location.hash**: 共有プリセットの URL 運搬。

**バックエンド需要の痕跡**:
- `fetch` / XHR / WebSocket: **一切なし**。ネットワーク通信は Google Fonts と
  Font Awesome の CDN 取得のみ。サーバ通信の痕跡なし。
- **永続化は localStorage が肩代わり**(サーバ永続化の代替):
  - `formulaLab.userSnippets.v1`(1309): ユーザースニペット辞典。
  - `formulaLab.formulas.v2`(1338、旧 `.v1` からの移行処理あり 1361/2692):
    Base + Chain の作業状態。
- **フォーム送信先**: なし(送信フォームは存在しない。入力はすべてローカル処理)。
- **ログイン/認証 UI**: なし。
- **ダミーデータ**: `DEFAULT_SNIPPETS`(1276–)は初回シード用の組み込みデータで、
  サーバ由来を装うものではなく本来ローカルの初期辞書。

観測される「需要」: このアプリは**完全にクライアント完結**。永続化のために
localStorage を、共有のために URL ハッシュ + クリップボードを使っている。
これらを「サーバに置くか否か」は次 Phase の判断(ここでは判断しない)。

### Foundation-readiness observations(構造的事実のみ・修正しない)
foundations.md 対照。あるもの/ないものを事実として記録:
- **デザイントークン(A)**: 色・フォントは CSS 変数で一部あり。ただし
  スペーシング・一部の色はハードコード混在。
- **型システム(B)**: なし(バニラ JS、TypeScript 不使用)。
- **設定/環境の外部化(A)**: なし(定数は散在。localStorage キーは定数化済み)。
- **マジック定数(A)**: 多数(2048=FFT/フレーム長, 64=frameCount, DPR 処理、
  色コード等)。一部は名前付き、一部は直値。
- **レイヤ分離(E)**: なし。パーサ / 生成 / 描画 / オーディオ / UI 配線 / 永続化 /
  エディタが 1 スクリプト内にフラットに同居(関数単位では分かれているが
  モジュール境界・依存方向は未整理)。
- **状態管理アーキテクチャ(E)**: なし。グローバル変数 + DOM に分散。
- **テスタビリティ(E)**: 低。純関数(tokenize/parse/compile/fft/generate/
  formatFormula 等)は取り出せば単体テスト可能だが、DOM/グローバルと密結合の
  箇所も多い。テストは存在しない。
- **アクセシビリティ(F)**: 一部あり(モーダルに `role="dialog"`
  `aria-modal`、サマリ行に `role="button"` `tabindex`)。網羅性は未評価。
- **i18n(A)**: なし。UI 文字列・説明文は日本語でハードコード。
- **ビルド規律(G, lint/format/typecheck/CI)**: なし(ビルド環境自体が不在)。

---

## Diagnosis
N/A(phase1a は観測のみ。診断・評価・改善提案は行わない。上記の
foundation-readiness は「有無の事実」であり評価ではない。)

---

## Backend-demand traces
- サーバ通信の痕跡: **なし**(fetch/XHR/WS ゼロ)。アプリはクライアント完結。
- 永続化の肩代わり: **localStorage 2 キー**(スニペット辞典、Base/Chain 作業状態)。
  → サーバ永続化にするかはローカルのままかは Phase 2 のスコープ判断。
- 共有機構: URL ハッシュ埋め込み + クリップボード(サーバ不要の共有)。
- 認証・フォーム送信・外部業務 API: なし。
- 外部取得は CDN(フォント・アイコン)のみ。オフライン化やセルフホストの
  是非は Phase 2/5 の判断(ここでは事実記録のみ)。

---

## Deferred judgments
- レスポンシブの `@media` ブレークポイントの有無は精査していない(判断保留)。
- ScriptProcessorNode(非推奨)を AudioWorklet に替えるべきかは技術判断
  (Phase 5)であり、ここでは「非推奨 API を使用中」の事実のみ。
- localStorage 永続化をサーバに移すか否かは Phase 2 のバックエンドスコープ判断。
- CDN 依存(フォント・アイコン)をセルフホストするかは Phase 5 判断。
- インライン `style=""` 属性の網羅数は数え切っていない(概数のみ)。

---

## Behavior Checklist
振る舞い検証ゲート(P4/P7/P8)の唯一の基準。単一ページアプリのため
1 セクション + 初期化。番号付き「操作 → 期待結果」。

### 初期化 / ロード
1. [ ] ページを開く → Base 数式の初期値が読み込まれ、4 つの canvas
   (wave/table3d/spec/phase)に波形・スペクトル・位相が描画される。
2. [ ] `#p=` ハッシュ付き URL で開く → ハッシュ内の Base/Chain/preset名が
   復元され、その状態で描画される(localStorage より優先)。
3. [ ] ハッシュなしで開き直す → 前回 localStorage に保存された Base/Chain が
   復元される。
4. [ ] Editor は起動時に Base を開いている(`selectTarget({kind:'base'})`)。

### Base 数式編集
5. [ ] Base サマリ行をクリック → Editor に Base 数式が開く。
6. [ ] Editor で数式を編集 → ハイライト表示が更新され、波形が再評価される。
7. [ ] 不正な数式を入力 → `#err` にエラーメッセージ(日本語)が表示される。
8. [ ] `q` を含む式 → FFT/加算(スペクトル)モードとして扱われ modebadge が
   それを示す。`q` を含まない式 → 時間領域として扱われる。
9. [ ] Shift+Alt+F → 数式が整形(インデント/改行)される。
10. [ ] Tab → インデントが挿入される。
11. [ ] Alt+ドラッグ(数値上) → 数値がスクラブ調整され波形が更新される。
12. [ ] 入力中にオートコンプリート候補が出る → 選択で挿入される。

### Chain(Filter / Phase ステージ)
13. [ ] 「+ Filter」→ CHAIN に filter ステージが追加され、Editor に開く。
14. [ ] 「+ Phase」→ CHAIN に phase ステージが追加される。
15. [ ] ステージのサマリ行クリック → Editor にそのステージ式が開く。
16. [ ] ステージの mute トグル → そのステージが処理から除外され波形が変わる。
17. [ ] ステージの delete → そのステージが削除される(開いていた場合は Base に戻る)。
18. [ ] ステージをドラッグ&ドロップ → 順序が入れ替わり波形が再評価される。

### プレビュー / 試聴
19. [ ] WT Position スライダー操作 → 現フレーム波形(#wave)が該当フレームに更新。
20. [ ] Frames セレクト変更 → フレーム数が変わり table3d が再生成される。
21. [ ] Note セレクト変更 → 試聴ピッチが変わる。
22. [ ] Scan を LFO に設定 → 再生中に WT Position が自動スキャンされスライダーも追従。
23. [ ] ▶ Play → Web Audio で試聴音が鳴り、ボタンが ■ Stop になる。
24. [ ] ■ Stop → 音が止まりボタンが ▶ Play に戻る。
25. [ ] Spectrum の zoom セレクト変更 → スペクトル表示範囲が変わる。
26. [ ] table3d をドラッグ → 3D ビューが回転する。

### エクスポート / プリセット
27. [ ] ⬇ .wav → Serum 用 clm チャンク付き wav ファイルがダウンロードされる。
28. [ ] ⬇ .png → 2048×256 の Serum Image 用 png がダウンロードされる。
29. [ ] プリセット保存(download アイコン) → Base/Chain の JSON がダウンロードされる。
30. [ ] プリセット読込(upload アイコン) → JSON を選ぶと Base/Chain が復元される。
31. [ ] 共有(link アイコン) → URL がクリップボードにコピーされ、アドレスバーの
    ハッシュが更新される。
32. [ ] preset name 入力 → 保存/共有時にその名前が含まれる。
33. [ ] reseed(サイコロ) → rand()/rrnd() のシードが変わり波形が変化する。
34. [ ] Refresh ↵ → 式を再評価し全ビューが更新される。

### スニペット辞典(モーダル)
35. [ ] Snippets ボタン → モーダルが開き辞典一覧が表示される。
36. [ ] モーダル内「追加」→ フォームで新規スニペットを保存でき、補完候補に反映。
37. [ ] スニペットの編集/削除 → 変更が localStorage に保存され補完に反映。
38. [ ] スニペット Export → JSON ファイルがダウンロードされる。
39. [ ] スニペット Import → JSON を選ぶと辞典にマージ(追加/更新/スキップ件数表示)。
40. [ ] Close ボタン / Esc / オーバーレイクリック → モーダルが閉じる。
