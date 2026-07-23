# Structure (phase3-structure)

Phase 2 で確定した意図・契約・用語台帳を4枚の Mermaid 図に写したもの。要素名は
`.h2p/ubiquitous.md` の識別子に従う。backend: none のため backend 3層と
`shared` は描かない(frontend 3層のみ)。ここで新しい機能・意図は足さない
(足したくなったら Phase 2 へのロールバック判断)。

構成モジュール名は台帳の名詞に役割接尾辞(View / Store / Serializer /
Generator / Parser / Player 等)を付けて構成している(命名文法 Part 2 準拠)。

---

## Diagram 1: Application structure
Notation: Mermaid flowchart。UI / logic / data-access の3層を subgraph で示し、
依存方向を矢印で表す。読み取れるべき設計意図: **UI は契約(シリアライズ形式)を
直接知らない**、**永続化・共有・ファイル形式に触れるのは data-access 層だけ**。

```mermaid
graph TD
  subgraph UI["UI layer (render + handle events)"]
    Header["PresetBar / Toolbar<br/>(presetName, save/load/share, reseed, refresh)"]
    Editor["FormulaEditor<br/>(highlight / format / numberScrub)"]
    Autocomplete["Autocomplete<br/>(completion popup)"]
    ChainView["ChainView → StageRow*<br/>(repeated; drag-reorder, mute, delete)"]
    BaseSummary["BaseSummary"]
    Visuals["Visualizers:<br/>FrameWaveformView · WavetableOverviewView(3D)<br/>· SpectrumView · PhaseView"]
    Preview["PreviewControls<br/>(play, note, frames, scan, WT position)"]
    ExportUI["ExportControls (.wav / .png)"]
    SnippetModal["SnippetDictionaryModal → SnippetRow*<br/>(repeated; add/edit/delete, import/export)"]
  end

  subgraph LOGIC["Logic / domain layer (pure, side-effect free)"]
    Parser["FormulaParser (tokenize → parse)"]
    Compiler["FormulaCompiler (compile → evaluable fn)"]
    Generator["WavetableGenerator<br/>(Base + chain → Wavetable)"]
    FFT["fft"]
    Formatter["FormulaFormatter (format / unformat / highlight)"]
    CompletionProvider["CompletionProvider<br/>(builtins + SnippetDictionary → completions)"]
    Exporter["SerumExporter (build .wav / .png bytes)"]
    PresetBuilder["PresetBuilder (build Preset from Base+chain+name)"]
  end

  subgraph DATA["Data-access layer (the seam: persistence / share / files)"]
    PresetStore["PresetStore (load/save Preset ↔ localStorage)"]
    PresetSerializer["PresetSerializer<br/>(toJson/parsePreset, encodePresetToHash/parse)"]
    SnippetStore["SnippetStore (load/save SnippetDictionary ↔ localStorage)"]
    FileIO["FileIO (download blob / read file)"]
    ShareLink["ShareLink (clipboard + history hash)"]
    Player["WavetablePlayer (Web Audio preview)"]
  end

  %% UI depends on logic, never on serialization formats directly
  Editor --> Compiler
  Editor --> Formatter
  Editor --> Autocomplete
  Autocomplete --> CompletionProvider
  ChainView --> Generator
  BaseSummary --> Generator
  Visuals --> Generator
  Preview --> Player
  ExportUI --> Exporter
  Header --> PresetBuilder

  %% logic uses lower-level pure logic
  Compiler --> Parser
  Generator --> Compiler
  Generator --> FFT
  Exporter --> Generator

  %% UI reaches persistence/share/files ONLY through the data-access layer
  Header --> PresetStore
  Header --> ShareLink
  Header --> FileIO
  SnippetModal --> SnippetStore
  SnippetModal --> FileIO
  ExportUI --> FileIO

  %% only data-access knows the serialized shapes (the contract seam)
  PresetStore --> PresetSerializer
  ShareLink --> PresetSerializer
  FileIO --> PresetSerializer
  PresetBuilder --> PresetStore
  CompletionProvider --> SnippetStore
```

**継ぎ目(将来サーバ追加時の差し替え点)**: UI → data-access → serializer の
一方向。UI は `Preset` を値として扱うだけで、JSON/base64url/localStorage の
どれになるかを知らない。将来クラウド保存にするなら `PresetStore` /
`SnippetStore` の実装を差し替えるだけで UI・logic は不変。

---

## Diagram 2: Data types
Notation: Mermaid classDiagram。**交換・永続化される形だけ**を置く(データ
アクセス境界を越えるもの)。UI の一時状態(Diagram 3)や、派生する実行時
データ(Wavetable)は**ここに混ぜない**。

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
  class SnippetCategory {
    <<enumeration>>
    spectrum
    additive
  }
  class SnippetDictionary {
    +Snippet[] snippets
  }

  Preset "1" *-- "0..*" Stage : chain (ordered)
  Stage --> StageType
  SnippetDictionary "1" *-- "0..*" Snippet
  Snippet --> SnippetCategory
```

注: `Preset` の3表現(ファイルJSON / URLハッシュ base64url / localStorage）は
**同一の `Preset` 型**であり、`PresetSerializer` の関数がその型を入出力する。
レガシー判別子 `'phase'` は読込時に `'phaser'` へ正規化。

---

## Diagram 3: State structure
Notation: Mermaid flowchart。frontend が持つ状態を **domain(編集中の文書) /
derived(派生) / ui-local(一時) / runtime(セッション) / persisted** に分類し、
どの層/コンポーネントが所有するかを示す。**契約型(Diagram 2)は混ぜない**。
具体的な状態管理機構は Phase 5 で選ぶ(ここは論理的な所有関係のみ)。

```mermaid
flowchart TD
  subgraph DOMAIN["domain state — the document being edited (in-memory Preset)"]
    Base["base: string (Base formula src)"]
    Chain["chain: Stage[] (order matters)"]
    Name["presetName: string"]
  end

  subgraph DERIVED["derived state — pure function of domain(+seed, frameCount)"]
    Wavetable["Wavetable { frames: Frame[], spectra, phases,<br/>isSpectral, frameCount } — recomputed on change"]
    Completions["completions (builtins + SnippetDictionary)"]
  end

  subgraph UILOCAL["ui-local / transient state (per component)"]
    EditTarget["editTarget (SEL): {kind:'base'} | {kind:'stage', i}"]
    ViewCtl["zoom · wtPosition · note · frameCount-select · scan"]
    View3D["overview 3D rotation"]
    ModalUI["snippet modal open · snipEditIndex · autocomplete popup"]
  end

  subgraph RUNTIME["runtime / session state"]
    Seed["seed (rand/rrnd reproducibility)"]
    Audio["audio nodes · playing · playhead phase · scanPhase"]
  end

  subgraph PERSISTED["persisted / shared (via data-access layer)"]
    LSPreset["localStorage: Preset (formulaLab.formulas.v2)"]
    LSSnip["localStorage: SnippetDictionary (userSnippets.v1)"]
    UrlHash["URL hash: shared Preset (#p=...)"]
  end

  DOMAIN -->|"generate()"| Wavetable
  Seed --> Wavetable
  ViewCtl -->|frameCount| Wavetable
  Wavetable --> Audio
  DOMAIN -->|save / share| PERSISTED
  PERSISTED -->|load on boot| DOMAIN
  LSSnip --> Completions
```

Diagram 2 との違い: Diagram 2 は「境界を越える形」、Diagram 3 は「画面が動くのに
必要な状態」。`Wavetable`/`Frame` は永続化も通信もされない**派生実行時データ**
なので、型は Diagram 2 に置かず状態として D3 に置く(結合防止の分離)。

---

## Diagram 4: Flow chart
Notation: Mermaid flowchart。主要動線(Phase 2 の How)。データアクセス境界を
越える箇所(永続化 / 共有 / ファイル入出力 = backend none における「契約を通す
交換」)を 💾 で注記。

```mermaid
flowchart TD
  Start([起動]) --> HasHash{URL に #p= ?}
  HasHash -- yes --> LoadHash["parsePresetFromHash → Preset 💾"]
  HasHash -- no --> LoadLS["loadPreset from localStorage 💾"]
  LoadHash --> OpenBase["Editor に Base を開く"]
  LoadLS --> OpenBase

  OpenBase --> Edit["数式を編集 / スニペット挿入<br/>(FormulaEditor + Autocomplete)"]
  Edit --> Gen["WavetableGenerator: Base+chain → Wavetable"]
  Gen --> Show["Visualizers 更新 + PreviewControls"]
  Show --> Preview["▶ Play: WavetablePlayer で試聴"]

  Edit --> ChainOp["Chain 操作: add / reorder / mute / delete"]
  ChainOp --> Gen

  Show --> Branch{出力する?}
  Branch -- Export --> Exp["SerumExporter → .wav / .png<br/>FileIO で保存 💾"]
  Branch -- Save --> Save["PresetBuilder → PresetStore 💾"]
  Branch -- Share --> Share["encodePresetToHash → ShareLink<br/>(clipboard + history) 💾"]
  Branch -- 続行 --> Edit

  SnipOpen["Snippets を開く"] --> SnipCrud["add/edit/delete/import/export<br/>SnippetStore 💾 → completions 更新"]
  SnipCrud --> Edit
```

---

## Migration plan
N/A(Type A — 構造は新規に与える。移行ステップ表は Type B 専用)。
