# アーキテクチャ

Formula Lab の構造。frontend 単体(バックエンドなし)、**3層(state → services →
data)+ 依存ゼロの純粋コア**。図の要素名は用語台帳(`docs/lexicon/terms.csv`)の識別子に
従う。判断の経緯は [`ui-reaches-data-through-services`](codifier/index.html#ui-reaches-data-through-services)。

## 図1: アプリケーション構造(3層と依存方向)

読み取るべき設計意図: **UI はシリアライズ形式を直接知らない**、**`data/` を import
するのは services 層だけ**、**純粋コアは依存を持たずどの層からも呼べる**(だから
段に並べず横に置く)。

```mermaid
graph TD
  subgraph STATE["state 層(描画 + イベント処理 + アプリ状態)"]
    Header["PresetBar / Toolbar"]
    Editor["FormulaEditor(ハイライト/整形/数値スクラブ)"]
    Autocomplete["Autocomplete(補完ポップアップ)"]
    ChainView["ChainView → StageRow*(反復・並べ替え/mute/削除)"]
    BaseSummary["BaseSummary"]
    Visuals["Visualizers: FrameWaveform / Overview3D / Spectrum / Phase"]
    Preview["PreviewControls(play/note/frames/pos)"]
    ExportUI["ExportControls(.wav / .png)"]
    SnippetModal["SnippetDictionaryModal → SnippetRow*"]
    Store["AppState(state.svelte.ts)"]
  end

  subgraph SERVICES["services 層(ユースケース — data/ への唯一の入口)"]
    PresetService["PresetService(Preset の save / load / share、loadInitialState)"]
    ExportService["WavetableExportService(.wav / .png)"]
    SnippetService["SnippetService(スニペット JSON の import / export)"]
  end

  subgraph DATA["data 層(継ぎ目: 永続化 / 共有 / ファイル / 音)"]
    PresetStore["PresetStore(Preset ↔ localStorage)"]
    PresetSerializer["PresetSerializer(toJson/parse, hash 変換)"]
    SnippetStore["SnippetStore(SnippetDictionary ↔ localStorage)"]
    FileIO["FileIO(blob DL / file 読み込み)"]
    Clipboard["Clipboard(テキストコピー)"]
    ShareLink["ShareLink(history hash 変換)"]
    PngEncoder["PngEncoder(pixels → Blob、canvas 経由)"]
    Player["WavetablePlayer(AudioWorklet 試聴)"]
  end

  subgraph CORE["純粋コア — 依存ゼロ、どの層からも呼べる"]
    Parser["FormulaParser(tokenize → parse)"]
    Compiler["FormulaCompiler(compile → 評価関数)"]
    Generator["WavetableGenerator(Base + chain → Wavetable)"]
    FFT["fft"]
    Playback["playback(オーディオ1ブロックの生成)"]
    Formatter["FormulaFormatter(format / unformat / highlight)"]
    CompletionProvider["CompletionProvider(builtins + SnippetDictionary)"]
    Exporter["SerumExporter(.wav / .png バイト生成)"]
  end

  Header --> PresetService
  ExportUI --> ExportService
  SnippetModal --> SnippetService
  Store --> PresetService
  Preview -. "例外: インスタンスを保持(app の getter が要る)" .-> Player

  PresetService --> PresetStore
  PresetService --> PresetSerializer
  PresetService --> ShareLink
  PresetService --> FileIO
  PresetService --> Clipboard
  ExportService --> Exporter
  ExportService --> FileIO
  ExportService --> PngEncoder
  SnippetService --> SnippetStore
  SnippetService --> FileIO
  Store -. "例外: store は自分の状態だけ書く" .-> PresetStore

  Editor --> Compiler
  Editor --> Formatter
  Editor --> Autocomplete
  Autocomplete --> CompletionProvider
  ChainView --> Generator
  Visuals --> Generator
  Store --> Generator
  Compiler --> Parser
  Generator --> Compiler
  Generator --> FFT
  Exporter --> Generator
  Player --> Playback
  PresetStore --> PresetSerializer
  ShareLink --> PresetSerializer
  CompletionProvider --> SnippetStore
```

**継ぎ目(将来サーバ追加時の差し替え点)**: UI は `Preset` を値として扱うだけで、
JSON/base64url/localStorage のどれになるかを知らない。クラウド保存にするなら
`PresetStore`/`SnippetStore`(= `src/lib/data/preset.ts`・`snippet-store.ts`)の
実装差し替えのみで state・services・純粋コアは不変。純粋なシリアライザを敢えて
`data/` に同居させているのは、形式と I/O をまとめて差し替えるため([`serializers-live-in-data`](codifier/index.html#serializers-live-in-data))。

## 図2: データ型(永続化・交換される形のみ)

UI の一時状態や派生実行時データ(Wavetable)はここに含めない。

```mermaid
classDiagram
  class Preset {
    +int formatVersion
    +string name
    +string base
    +Stage[] chain
  }
  class Stage {
    +StageType type
    +string src
    +bool isMuted
  }
  class StageType {
    <<enumeration>>
    filter
    phaser
  }
  class Snippet {
    +string label
    +string insert
    +string[] tags?
  }
  Preset "1" *-- "0..*" Stage : chain(順序あり)
  Stage --> StageType
```

内部の Stage も正準形(`type:'filter'|'phaser'`, `isMuted`)で、シリアライズ形と一致。
`PresetSerializer` は検証 + (逆)シリアライズを担う(旧形式は非対応)。

## 図3: 状態構造(状態の分類と所有)

frontend が持つ状態を分類。契約型(図2)とは混ぜない。

```mermaid
flowchart TD
  subgraph DOMAIN["domain 状態(編集中のPreset)"]
    Base["base: string"]
    Chain["chain: Stage[]"]
    Name["presetName: string"]
  end
  subgraph DERIVED["派生状態"]
    Wavetable["Wavetable {frames, spectra, phases, isSpectral} — 変更時に再計算"]
    Completions["completions"]
  end
  subgraph UILOCAL["ui-local / 一時"]
    EditTarget["editTarget"]
    ViewCtl["zoom / wtPosition / note / frames"]
  end
  subgraph RUNTIME["runtime / セッション"]
    Seed["seed"]
    Audio["AudioWorklet node / isPlaying / phase(WavetablePlayer が所有)"]
  end
  subgraph PERSISTED["persisted / 共有"]
    LSPreset["localStorage: Preset"]
    LSSnip["localStorage: SnippetDictionary"]
    UrlHash["URL hash: 共有 Preset"]
  end
  DOMAIN -->|generate| Wavetable
  Seed --> Wavetable
  Wavetable --> Audio
  DOMAIN -->|save / share| PERSISTED
  PERSISTED -->|起動時 load| DOMAIN
```

`Wavetable`/`Frame` は永続化も通信もされない**派生実行時データ**なので、型は図2に
置かず状態として図3に置く(結合防止の分離)。実装は `src/lib/state.svelte.ts`
(Svelte 5 runes、派生 Wavetable は `$derived`)。

`chordVersion` は ui-local で、それ自体に値はない。spectrum / phase ビューは
バーを chroma で色付けするが、色を決めるコードトーン集合は `Wavetable` の一部で
はない。集合が変わったときに再描画させるのがこのカウンタの役目。

## 図4: 主要フロー(💾 = data/ を跨ぐ。必ず service 経由)

```mermaid
flowchart TD
  Start([起動]) --> Init["PresetService.loadInitialState 💾"]
  Init --> HasHash{URL に #p= ?}
  HasHash -- yes --> LoadHash["parsePresetFromHash"]
  HasHash -- no --> LoadLS["loadWorkingState"]
  LoadHash --> OpenBase["Editor に Base を開く"]
  LoadLS --> OpenBase
  OpenBase --> Edit["数式編集 / スニペット挿入"]
  Edit --> Gen["WavetableGenerator"]
  Gen --> Show["Visualizers + PreviewControls"]
  Show --> Preview["Play: WavetablePlayer"]
  Edit --> ChainOp["Chain: add / reorder / mute / delete"]
  ChainOp --> Gen
  Show --> Branch{出力?}
  Branch -- Export --> Exp["WavetableExportService → .wav/.png 💾"]
  Branch -- Save --> Save["PresetService.savePreset 💾"]
  Branch -- Share --> Share["PresetService.sharePreset 💾"]
```

## レイヤ規約

- **純粋コアは framework 非依存 TS**(Svelte / DOM を import しない、`data/` も
  import しない)。`generate` と `playback` は純関数で、`generate` は Worker 化可能
  (`docs/gapple/features.yaml` の `stop-preview-dropouts`)。
- **`data/` を import するのは `services/` だけ**。例外は2つだけで、図1では点線で
  描いている: ① UI が保持する `WavetablePlayer` インスタンス(`app` の getter が要り、
  services には持たせられない) ② store の永続化メソッド(`persist()` /
  `persistSnippets()`。自分の状態の書き出しのみ)。
- **`services/` は `app` を import しない** — 引数と戻り値のみ。
- **data 層のみがシリアライズ形式を知る**。UI は契約を直接持たない。
- **`data/` は継ぎ目を UI から観測させる必要がある場合に限り runes 可**。その場合
  ファイル名は `*.svelte.ts`(`player.svelte.ts`)。
- **型(図2)と状態(図3)を混ぜない**。
