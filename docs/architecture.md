# Architecture

Structure of Formula Lab. Frontend only (no backend). **Three layers (state →
services → data) plus a dependency-free pure core.** Diagram element names
follow the term ledger (`ubiquitous.md`); the reasoning is in
[`ui-reaches-data-through-services`](codifier/index.html#ui-reaches-data-through-services). 日本語版:
`ja-JP/architecture.md`.

## Diagram 1: Application structure (layers & dependency direction)

Design intent to read off the diagram: **the UI never knows the serialized
format directly**; **only the services layer imports `data/`**; **the pure core
has no dependencies and may be called from anywhere**, which is why it is drawn
beside the stack rather than inside it.

```mermaid
graph TD
  subgraph STATE["state layer (render, handle events, hold app state)"]
    Header["PresetBar / Toolbar"]
    Editor["FormulaEditor (highlight/format/number-scrub)"]
    Autocomplete["Autocomplete (completion popup)"]
    ChainView["ChainView → StageRow* (repeat; reorder/mute/delete)"]
    BaseSummary["BaseSummary"]
    Visuals["Visualizers: FrameWaveform / Overview3D / Spectrum / Phase"]
    Preview["PreviewControls (play/note/frames/pos)"]
    ExportUI["ExportControls (.wav / .png)"]
    SnippetModal["SnippetDictionaryModal → SnippetRow*"]
    Store["AppState (state.svelte.ts)"]
  end

  subgraph SERVICES["services layer (use cases — the only entry point to data/)"]
    PresetService["PresetService (save / load / share Preset, loadInitialState)"]
    ExportService["WavetableExportService (.wav / .png)"]
    SnippetService["SnippetService (import / export snippet JSON)"]
  end

  subgraph DATA["data layer (the seam: persistence / share / files / audio)"]
    PresetStore["PresetStore (Preset ↔ localStorage)"]
    PresetSerializer["PresetSerializer (toJson/parse, hash codec)"]
    SnippetStore["SnippetStore (SnippetDictionary ↔ localStorage)"]
    FileIO["FileIO (blob download / file read)"]
    Clipboard["Clipboard (copy text)"]
    ShareLink["ShareLink (history hash codec)"]
    PngEncoder["PngEncoder (pixels → Blob via canvas)"]
    Player["WavetablePlayer (AudioWorklet preview)"]
  end

  subgraph CORE["pure core — no dependencies, callable from any layer"]
    Parser["FormulaParser (tokenize → parse)"]
    Compiler["FormulaCompiler (compile → evaluable fn)"]
    Generator["WavetableGenerator (Base + chain → Wavetable)"]
    FFT["fft"]
    Playback["playback (render one audio block)"]
    Formatter["FormulaFormatter (format / unformat / highlight)"]
    CompletionProvider["CompletionProvider (builtins + SnippetDictionary)"]
    Exporter["SerumExporter (build .wav / .png bytes)"]
  end

  Header --> PresetService
  ExportUI --> ExportService
  SnippetModal --> SnippetService
  Store --> PresetService
  Preview -. "exception: holds the instance (needs app getters)" .-> Player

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
  Store -. "exception: the store persists its own state" .-> PresetStore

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

**The seam (future-backend swap point):** the UI handles `Preset` as a value and
does not know whether it becomes JSON / base64url / localStorage. To add cloud
storage, replace `PresetStore` / `SnippetStore` (`src/lib/data/preset.ts`,
`snippet-store.ts`) only — state, services and the pure core stay unchanged.
Pure serializers deliberately live in `data/` next to the I/O they serve, so the
format and its transport are replaced together ([`serializers-live-in-data`](codifier/index.html#serializers-live-in-data)).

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
    +string insert
    +string[] tags?
  }
  Preset "1" *-- "0..*" Stage : chain (ordered)
  Stage --> StageType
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
    ViewCtl["zoom / wtPosition / note / frames"]
  end
  subgraph RUNTIME["runtime / session"]
    Seed["seed"]
    Audio["AudioWorklet node / isPlaying / phase (owned by WavetablePlayer)"]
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

`chordVersion` is ui-local and carries no value of its own. The spectrum and
phase views tint their bars by chroma, and the chord-tone set that decides the
tint is not part of the `Wavetable` — bumping the counter is what re-renders
them when that set changes.

## Diagram 4: Primary flow (💾 = crosses into data/, always via a service)

```mermaid
flowchart TD
  Start([boot]) --> Init["PresetService.loadInitialState 💾"]
  Init --> HasHash{URL has #p= ?}
  HasHash -- yes --> LoadHash["parsePresetFromHash"]
  HasHash -- no --> LoadLS["loadWorkingState"]
  LoadHash --> OpenBase["open Base in the Editor"]
  LoadLS --> OpenBase
  OpenBase --> Edit["edit formula / insert snippet"]
  Edit --> Gen["WavetableGenerator"]
  Gen --> Show["Visualizers + PreviewControls"]
  Show --> Preview["Play: WavetablePlayer"]
  Edit --> ChainOp["Chain: add / reorder / mute / delete"]
  ChainOp --> Gen
  Show --> Branch{output?}
  Branch -- Export --> Exp["WavetableExportService → .wav/.png 💾"]
  Branch -- Save --> Save["PresetService.savePreset 💾"]
  Branch -- Share --> Share["PresetService.sharePreset 💾"]
```

## Layer rules

- **The pure core is framework-agnostic TS** (no Svelte / DOM imports, no
  imports from `data/`). `generate` and `playback` are pure functions;
  `generate` is Worker-ready (`issues.md` ISSUE-001).
- **`services/` is the only importer of `data/`.** Exactly two exceptions, both
  drawn as dotted edges in Diagram 1: the `WavetablePlayer` instance held by the
  UI (it needs getters into `app`, which services may not hold), and
  the store's persistence methods (`persist()`, `persistSnippets()`), which may
  only write state the store already owns.
- **`services/` never imports `app`** — arguments in, values out.
- **Only the data layer knows serialization formats.** The UI never holds
  the contract directly.
- **`data/` may use runes** where a seam must be observable by the UI; such a
  file is named `*.svelte.ts` (`player.svelte.ts`).
- **Never mix types (Diagram 2) with state (Diagram 3).**
