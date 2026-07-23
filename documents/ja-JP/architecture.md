# アーキテクチャ

Formula Lab の構造。frontend 単体(バックエンドなし)、**3層 + 一方向依存**。
図の要素名は用語台帳(`../ubiquitous.md`)の識別子に従う。

## 図1: アプリケーション構造(3層と依存方向)

読み取るべき設計意図: **UI はシリアライズ形式を直接知らない**、**永続化・共有・
ファイル形式に触れるのは data-access 層だけ**。

```mermaid
graph TD
  subgraph UI["UI 層(描画 + イベント処理)"]
    Header["PresetBar / Toolbar"]
    Editor["FormulaEditor(ハイライト/整形/数値スクラブ)"]
    Autocomplete["Autocomplete(補完ポップアップ)"]
    ChainView["ChainView → StageRow*(反復・並べ替え/mute/削除)"]
    BaseSummary["BaseSummary"]
    Visuals["Visualizers: FrameWaveform / Overview3D / Spectrum / Phase"]
    Preview["PreviewControls(play/note/frames/scan/pos)"]
    ExportUI["ExportControls(.wav / .png)"]
    SnippetModal["SnippetDictionaryModal → SnippetRow*"]
  end

  subgraph LOGIC["Logic 層(純粋・副作用なし)"]
    Parser["FormulaParser(tokenize → parse)"]
    Compiler["FormulaCompiler(compile → 評価関数)"]
    Generator["WavetableGenerator(Base + chain → Wavetable)"]
    FFT["fft"]
    Formatter["FormulaFormatter(format / unformat / highlight)"]
    CompletionProvider["CompletionProvider(builtins + SnippetDictionary)"]
    Exporter["SerumExporter(.wav / .png バイト生成)"]
  end

  subgraph DATA["Data-access 層(継ぎ目: 永続化 / 共有 / ファイル)"]
    PresetStore["PresetStore(Preset ↔ localStorage)"]
    PresetSerializer["PresetSerializer(toJson/parse, hash 変換)"]
    SnippetStore["SnippetStore(SnippetDictionary ↔ localStorage)"]
    FileIO["FileIO(blob DL / file 読み込み)"]
    ShareLink["ShareLink(clipboard + history hash)"]
    Player["WavetablePlayer(Web Audio 試聴)"]
  end

  Editor --> Compiler
  Editor --> Formatter
  Editor --> Autocomplete
  Autocomplete --> CompletionProvider
  ChainView --> Generator
  Visuals --> Generator
  Preview --> Player
  ExportUI --> Exporter
  Compiler --> Parser
  Generator --> Compiler
  Generator --> FFT
  Exporter --> Generator
  Header --> PresetStore
  Header --> ShareLink
  Header --> FileIO
  SnippetModal --> SnippetStore
  ExportUI --> FileIO
  PresetStore --> PresetSerializer
  ShareLink --> PresetSerializer
  CompletionProvider --> SnippetStore
```

**継ぎ目(将来サーバ追加時の差し替え点)**: UI は `Preset` を値として扱うだけで、
JSON/base64url/localStorage のどれになるかを知らない。クラウド保存にするなら
`PresetStore`/`SnippetStore`(= `src/lib/data/preset.ts`・`snippet-store.ts`)の
実装差し替えのみで UI・logic は不変。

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
    +SnippetCategory category
    +string insert
    +int[2] sel?
    +int caret?
  }
  Preset "1" *-- "0..*" Stage : chain(順序あり)
  Stage --> StageType
  Snippet --> SnippetCategory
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
    ViewCtl["zoom / wtPosition / note / frames / scan"]
  end
  subgraph RUNTIME["runtime / セッション"]
    Seed["seed"]
    Audio["audio nodes / playing / phase"]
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

## 図4: 主要フロー(💾 = データアクセス境界)

```mermaid
flowchart TD
  Start([起動]) --> HasHash{URL に #p= ?}
  HasHash -- yes --> LoadHash["parsePresetFromHash 💾"]
  HasHash -- no --> LoadLS["loadWorkingState 💾"]
  LoadHash --> OpenBase["Editor に Base を開く"]
  LoadLS --> OpenBase
  OpenBase --> Edit["数式編集 / スニペット挿入"]
  Edit --> Gen["WavetableGenerator"]
  Gen --> Show["Visualizers + PreviewControls"]
  Show --> Preview["Play: WavetablePlayer"]
  Edit --> ChainOp["Chain: add / reorder / mute / delete"]
  ChainOp --> Gen
  Show --> Branch{出力?}
  Branch -- Export --> Exp["SerumExporter → .wav/.png / FileIO 💾"]
  Branch -- Save --> Save["PresetStore 💾"]
  Branch -- Share --> Share["ShareLink 💾"]
```

## レイヤ規約

- **logic 層は framework 非依存 TS**(Svelte / DOM を import しない)。DSP コア
  (`generate`)は純関数で Worker 化可能(`../../issues.md` ISSUE-001)。
- **data-access 層のみがシリアライズ形式を知る**。UI は契約を直接持たない。
- **型(図2)と状態(図3)を混ぜない**。
