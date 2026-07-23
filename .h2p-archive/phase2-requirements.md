# Requirements (phase2-requirements)

## 5W1H
Phase 1 の観測事実から意図を復元し、対話で確定したもの。憶測での断定はせず、
確定できないものは「Out of scope / 保留」に置いた。

- **Why(存在理由)**: **Serum 2 の Formula 文字入力そのものを拡張し、可用性を
  上げた外部エディタ**。Serum 内蔵の Formula 欄は入力体験が貧弱で(文字数上限・
  ハイライトや補完なし・可視化や試聴なし・段積みなし)、複雑な数式ウェーブテーブル
  を追い込むのが難しい。本ツールはその Formula 入力を、上限のない編集面・
  シンタックスハイライト/整形/補完/数値スクラブ・波形/スペクトル/位相/3D俯瞰の
  可視化・Web Audio 試聴・Chain による段積み・スニペット辞典・プリセット共有で
  拡張し、最終的に Serum が読める形式(clm チャンク付き `.wav` / Image Import 用
  `.png`)で書き出して Serum に持ち込む。「Serum の数式入力を、まともに使える
  水準へ拡張する」ことが中核の存在理由。

- **Who(利用者)**: **公開Webアプリ**として不特定多数に配布する想定
  (Phase 2 決定)。対象は Serum 2 ユーザーで、倍音・加算合成・FFT・位相など
  数式表現に抵抗のない音作りの層。ロールは単一(一般利用者のみ。管理者・
  権限の区別なし)。UI 文言・解説は現状すべて日本語。

- **What(中心機能=MVP核)**:
  1. Base 数式の編集(専用エディタ: ハイライト/整形/補完/数値スクラブ)。
  2. Chain — Filter ステージ(`in` 参照の波形変形)/ Phase ステージ
     (位相 φ(p) 加算)を順に適用、ドラッグで並べ替え、mute/delete。
  3. ウェーブテーブル生成(q を含めば FFT/加算スペクトル領域、含まねば
     時間領域。乱数は Seed で再現可能)。
  4. 4種の可視化(現フレーム波形 / 全フレーム3D俯瞰 / スペクトル / 位相)。
  5. Web Audio によるリアルタイム試聴(Note・Frames・Scan LFO・WT Position)。
  6. Serum 向けエクスポート(`.wav` / `.png`)。
  補助機能: スニペット辞典(補完連動、追加/編集/削除、JSON 入出力)、
  プリセットの保存/読込(JSON)/ URL 共有。

- **When/Where(文脈)**: デスクトップブラウザ。Canvas を多用し、音作りの
  セッション中に随時起動して使う「道具」。継続的というより随時的な利用。

- **How(主要動線 — 振る舞いチェックリストへの対応)**:
  - 数式を書く/スニペットを挿す(CL 5–12, 35–39)→ Refresh で再評価
    (CL 34)→ 可視化と試聴で確認(CL 19–26)→ Chain で加工を重ねる
    (CL 13–18)→ Serum へエクスポート(CL 27–28)、または
    プリセットを保存/URL共有(CL 29–33)。
  - 起動時は URL ハッシュ優先 → なければ localStorage 復元(CL 1–4)。

## Scope
- **backend: none** — rationale: Phase 1(f) のとおりサーバ通信(fetch/XHR/WS)は
  ゼロで、アプリは完全にクライアント完結。永続化は localStorage が肩代わりし、
  共有は URL ハッシュ + クリップボードで成立している。外部 API 呼び出しも
  無し(CDN はフォント/アイコンの取得のみで、CORS・鍵秘匿の論点は発生しない)。
  痕跡は「自前永続化の肩代わり」だが、ユーザーは現機能に忠実な `none` を選択。
  → **Phase 8 はスキップ**、`shared/` の正準契約は作らない。
  ただし成長前提のため、永続化・共有・エクスポートの各形式は **データアクセス層の
  裏に隠す構造の継ぎ目**を用意する(将来サーバを足すなら差し替え1点で済む
  ように)。これは機能追加ではなく構造の継ぎ目であり First Principle 内。

- **maintenance horizon: long-term growth(長期・成長前提)** — 層の数は
  変えない(3層基準)。作り込みの深さとワークフロー(Phase 6)の厳格さを
  上げる。公開Web + 長期のため、特に **TypeScript 化・型契約・i18n readiness
  (現状 JP ハードコード)・a11y・レイヤ分離・テスタビリティ・性能の継ぎ目
  (パーサ/描画/オーディオの分割点)** を土台として重視する。

- **migration scope**: N/A(Type A — 全 Phase を実行)。

## Gap definition
N/A(Type A — 構造は新規に与える。既存コードの差分を詰める工程ではない)。

## Contracts
backend: none のため **API エンドポイント契約は作らない**。ただしローカル
永続化・共有・エクスポートの各形式は、データアクセス層が参照する**論理的な
データ契約(=リソースの正直な表現)**として軽く整理する。言語非依存。
`shared/` の正準物にはしない。

**契約引き上げの要点(FE 都合 → 正直な表現)**: 現状は同じ「プリセット」
という1リソースが、URL ハッシュ(base64url)・ダウンロード JSON・localStorage
(v1/v2 と形が違う)で微妙に別形で扱われている。ここを **単一の正準
`Preset` 形**に統一し、シリアライズ(JSON 化 / base64url 化)を別関心として
分離する。これが後の結合を断つ肝。

### Preset(プリセットの正準表現)
- shape: `{ formatVersion: number, name: string, base: string, chain: Stage[] }`
  - `name`: プリセット名(任意入力、空可)。
  - `base`: Base 数式のソース文字列。
  - `chain`: Stage の順序付き配列(下記)。
- serialization(**統一 `Preset` 型を入出力する純関数**として実装する。
  形は1つ、表現手段だけが違う):
  - ファイル: `toJson(preset)` / `parsePreset(text)` — `.json` DL/アップロード。
  - 共有URL: `encodePresetToHash(preset)` / `parsePresetFromHash(hash)` —
    中身は base64url(JSON)、`history.replaceState` で埋め込み。
  - localStorage(`formulaLab.formulas.v2`): `savePreset` / `loadPreset`。
    保存形は `{ base, chain }`(name 無し)だが、これも同じ `Preset` 型を
    シリアライズ/デシリアライズする関数の一表現に統一する。
- notes: FE 都合で散らばっていた3表現を1つの `Preset` 型に集約し、各シリアライズは
  その型を受け渡す関数に分離。`formatVersion` で旧 v1 store からの移行
  (現 1361/2692 のアドホック処理)を明示化する。

### Stage(チェーンの1段)
- shape: `{ type: StageType, src: string, isMuted: boolean }`
  - `type`: `'filter' | 'phaser'`(StageType)。FilterStage / PhaserStage の判別子。
  - `src`: その段の数式ソース。
  - `isMuted`: 処理から除外するか(現 `mute`)。
- notes: 現 `{type, src, mute}` を素直な表現に。boolean は `isMuted`(命名規則)。
  判別子の正準値は `'phaser'`。既存の localStorage / 共有URL に残る
  レガシー `'phase'` は読み込み時に `'phaser'` へ正規化する(既存の
  `'filter'→'additive'`(snippet)と同じ移行流儀)。

### Snippet(スニペット)/ SnippetDictionary
- Snippet shape: `{ label: string, category: SnippetCategory, insert: string,
  sel?: [number, number], caret?: number }`
  - `label`: 補完で打てる識別子(`^[A-Za-z][A-Za-z0-9_]*$`)。
  - `category`: `SnippetCategory` 列挙(現 `SNIPPET_CATEGORIES`。legacy
    `'filter'` は `'additive'` へ正規化するエイリアスあり)。
  - `insert`/`sel`/`caret`: 挿入テキストとプレースホルダ選択情報。
- SnippetDictionary serialization(JSON 入出力の封筒):
  `{ format: 'formula-lab.snippets', version: 1, snippets: Snippet[] }`
  またはベア配列も受理(インポート時)。
- localStorage: `formulaLab.userSnippets.v1`。
- notes: 形は妥当なので維持。`category` の許容値を名前付き列挙として固定する
  (Phase 5 でスキーマ手段=Zod 等を選ぶ)。

### Wavetable(生成結果 — 内部データ、永続化しない)
- shape(論理): `{ frames: Frame[], spectra, phases, isSpectral: boolean,
  frameCount: number }`。`Frame` は 1 フレームの波形サンプル列。
- notes: 現グローバル `table/spectra/phases/isSpectral/frameCount` に対応。
  永続化対象ではないが、描画・試聴・エクスポートが参照する中心データなので
  契約として明示(状態管理の継ぎ目の対象)。

### Export 形式(Serum 相互運用 — 出力のみ)
- `.wav`: Serum の `clm` チャンク(フレーム長 2048)付き PCM。
- `.png`: 2048×256、輝度=振幅、上端=フレーム0(Serum Image Import 仕様)。
- notes: Serum 側仕様に一致させる出力契約。数値(2048/256)は名前付き定数化の対象。

## Out of scope (backlog)
- **クラウド保存 / アカウント / スニペット共有サーバ**: 公開Webだが backend は
  none。将来これらを足す場合は、上記データアクセス層の継ぎ目が差し替え点になる
  (mock backend への昇格が handoff ポイント)。今は作らない。
- **翻訳カタログ / 言語切替 UI**: i18n は「文字列を外部化しロケール対応可能に
  する readiness」までが Phase 4 の範囲。翻訳そのもの・言語切替 UI は機能なので
  作らない(現状 JP のまま)。
- **ScriptProcessorNode → AudioWorklet 移行**: 技術判断は Phase 5。機能は不変。
- **CDN(フォント/アイコン)のセルフホスト**: Phase 5 判断。
- **レスポンシブ/モバイル対応の拡張**: 現状のデスクトップ前提レイアウトを維持
  (機能追加はしない)。
