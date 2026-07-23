# Architecture

Structure of Formula Lab. Frontend only (no backend). **Three layers +
one-way dependency.** Diagram element names follow the term ledger
(`ubiquitous.md`). 日本語版: `ja-JP/architecture.md`.

## Diagram 1: Application structure (layers & dependency direction)

Design intent to read off the diagram: **the UI never knows the serialized
format directly**; **only the data-access layer touches persistence / sharing /
file formats**.

```mermaid
graph TD
  subgraph UI["UI layer (render + handle events)"]
    Header["PresetBar / Toolbar"]
    Editor["FormulaEditor (highlight/format/number-scrub)"]
    Autocomplete["Autocomplete (completion popup)"]
    ChainView["ChainView → StageRow* (repeat; reorder/mute/delete)"]
    BaseSummary["BaseSummary"]
    Visuals["Visualizers: FrameWaveform / Overview3D / Spectrum / Phase"]
    Preview["PreviewControls (play/note/frames/scan/pos)"]
    ExportUI["ExportControls (.wav / .png)"]
    SnippetModal["SnippetDictionaryModal → SnippetRow*"]
  end

  subgraph LOGIC["Logic layer (pure, side-effect free)"]
    Parser["FormulaParser (tokenize → parse)"]
    Compiler["FormulaCompiler (compile → evaluable fn)"]
    Generator["WavetableGenerator (Base + chain → Wavetable)"]
    FFT["fft"]
    Formatter["FormulaFormatter (format / unformat / highlight)"]
    CompletionProvider["CompletionProvider (builtins + SnippetDictionary)"]
    Exporter["SerumExporter (build .wav / .png bytes)"]
  end

  subgraph DATA["Data-access layer (the seam: persistence / share / files)"]
    PresetStore["PresetStore (Preset ↔ localStorage)"]
    PresetSerializer["PresetSerializer (toJson/parse, hash codec)"]
    SnippetStore["SnippetStore (SnippetDictionary ↔ localStorage)"]
    FileIO["FileIO (blob download / file read)"]
    ShareLink["ShareLink (clipboard + history hash)"]
    Player["WavetablePlayer (Web Audio preview)"]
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

**The seam (future-backend swap point):** the UI handles `Preset` as a value and
does not know whether it becomes JSON / base64url / localStorage. To add cloud
storage, replace `PresetStore` / `SnippetStore` (`src/lib/data/preset.ts`,
`snippet-store.ts`) only — UI and logic stay unchanged.

## Diagram 2: Data types (persisted / exchanged shapes only)

Transient UI state and derived runtime data (Wavetable) are excluded.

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
  Preset "1" *-- "0..*" Stage : chain (ordered)
  Stage --> StageType
  Snippet --> SnippetCategory
```

The internal Stage is already canonical (`type:'filter'|'phaser'`, `isMuted`),
identical to the serialized shape, so `PresetSerializer` only validates +
(de)serializes (legacy formats unsupported).

## Diagram 3: State structure (classification & ownership)

Frontend-held state, classified. Never mixed with the contract types (Diagram 2).

```mermaid
flowchart TD
  subgraph DOMAIN["domain state (in-memory Preset)"]
    Base["base: string"]
    Chain["chain: Stage[]"]
    Name["presetName: string"]
  end
  subgraph DERIVED["derived state"]
    Wavetable["Wavetable {frames, spectra, phases, isSpectral} — recomputed on change"]
    Completions["completions"]
  end
  subgraph UILOCAL["ui-local / transient"]
    EditTarget["editTarget"]
    ViewCtl["zoom / wtPosition / note / frames / scan"]
  end
  subgraph RUNTIME["runtime / session"]
    Seed["seed"]
    Audio["audio nodes / playing / phase"]
  end
  subgraph PERSISTED["persisted / shared"]
    LSPreset["localStorage: Preset"]
    LSSnip["localStorage: SnippetDictionary"]
    UrlHash["URL hash: shared Preset"]
  end
  DOMAIN -->|generate| Wavetable
  Seed --> Wavetable
  Wavetable --> Audio
  DOMAIN -->|save / share| PERSISTED
  PERSISTED -->|load on boot| DOMAIN
```

`Wavetable`/`Frame` are derived runtime data (neither persisted nor
communicated), so their shape lives in state (Diagram 3), not in the contract
types (Diagram 2) — this separation prevents coupling. Implemented in
`src/lib/state.svelte.ts` (Svelte 5 runes; the derived Wavetable is `$derived`).

## Diagram 4: Primary flow (💾 = data-access boundary)

```mermaid
flowchart TD
  Start([boot]) --> HasHash{URL has #p= ?}
  HasHash -- yes --> LoadHash["parsePresetFromHash 💾"]
  HasHash -- no --> LoadLS["loadWorkingState 💾"]
  LoadHash --> OpenBase["open Base in the Editor"]
  LoadLS --> OpenBase
  OpenBase --> Edit["edit formula / insert snippet"]
  Edit --> Gen["WavetableGenerator"]
  Gen --> Show["Visualizers + PreviewControls"]
  Show --> Preview["Play: WavetablePlayer"]
  Edit --> ChainOp["Chain: add / reorder / mute / delete"]
  ChainOp --> Gen
  Show --> Branch{output?}
  Branch -- Export --> Exp["SerumExporter → .wav/.png / FileIO 💾"]
  Branch -- Save --> Save["PresetStore 💾"]
  Branch -- Share --> Share["ShareLink 💾"]
```

## Layer rules

- **The logic layer is framework-agnostic TS** (no Svelte / DOM imports). The
  DSP core (`generate`) is a pure function and is Worker-ready (`../issues.md`
  ISSUE-001).
- **Only the data-access layer knows serialization formats.** The UI never holds
  the contract directly.
- **Never mix types (Diagram 2) with state (Diagram 3).**
