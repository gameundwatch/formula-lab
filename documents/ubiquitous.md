# ubiquitous.md — canonical language of the project

This file is the project's **canon of meaning and naming** — the single source
of truth for terminology. Diagram element names, code identifiers, and document
terms all follow it. Canonical notation is **English** (this file lives at the
en-US docs root; the `ja-JP/` docs reference it rather than duplicating it). The
"Term (日本語)" column is retained because fixing the Japanese-term ⇄
English-identifier correspondence is the whole point of the ledger.

**When adding a concept**, register it here first (append-only); renaming an
existing term is a design change — do it deliberately.

---

## Part 1: Term Ledger

| Term (日本語) | Definition | Code identifier (English) | Origin |
|----------------|-----------|---------------------------|--------|
| 数式 | A Serum-compatible expression: a string describing waveform/amplitude/filter/phase and its evaluated tree | Formula | Phase1(b); footer syntax table |
| Base(基本式) | The primary formula f(x)/A(q) that founds the wavetable; the input to the chain | Base / baseFormula | Phase1(a) `#formula`; current `AMP` |
| チェーン | The ordered list of stages applied after Base, in order | chain | Phase1(a) `#chainList`; current `CHAIN` |
| ステージ(段) | One processing unit of the chain: `{ type, src, isMuted }` | Stage | Phase1(c) CHAIN element; contract Stage |
| Filterステージ / Filter式 | A stage that receives the previous waveform as `in` and transforms it (no q = time domain, with q = FFT-bin domain) | FilterStage (`type:'filter'`) | Phase1(a) `#addFilterStage` |
| Phaseステージ / Phase式 | A stage that adds φ(p) to each harmonic's phase; unit is cycles (1 = 360°) | PhaserStage (`type:'phaser'`) | Phase1(a) `#addPhaseStage` |
| ミュート | The state of a stage being temporarily excluded from processing | isMuted | Phase1(c) `mute` |
| ウェーブテーブル | The multi-frame waveform table; the final product of generation | Wavetable | Phase1; title |
| フレーム | One slice of the wavetable (a single waveform); position is y/z | Frame | Phase1(a) `#frames`, `#pos` |
| 倍音 | A harmonic component handled by additive/FFT; numbered q (amplitude) / p (phase) | Harmonic (q / p) | footer; Phase1(f) |
| スペクトル | The amplitude distribution over harmonics (chroma view) | Spectrum | Phase1(a) `#spec` |
| 位相(量) | The phase angle of each harmonic (cycles 0..1). Distinct from the PhaserStage operation | phase | Phase1(a) `#phasec` |
| シード | The RNG seed for rand()/rrnd(); the key to reproducibility | seed | Phase1(c) `SEED`; `#reseed` |
| プリセット | The unit of save/share: `{ name, base, chain }` | Preset | contract Preset; Phase1(f) |
| プリセット名 | The optional name of a preset | presetName | Phase1(a) `#presetName` |
| スニペット | A reusable formula fragment insertable via completion: `{ label, category, insert }` | Snippet | Phase1(a) `DEFAULT_SNIPPETS` |
| スニペット辞典 | The user's collection of snippets (persisted in localStorage) | SnippetDictionary | Phase1(f) `userSnippets` |
| スニペット分類 | The category enum of a snippet (spectrum / additive, etc.) | SnippetCategory | Phase1 `SNIPPET_CATEGORIES` |
| エディタ | The single editing surface for the currently selected formula; it appears inline in whichever row is expanded | Editor | Phase1(a) `#advLayers`; current `makeEditor` |
| 編集対象 | Which row is expanded into the Editor (Base or a specific Stage). Exactly one is always open — ADR-0003 | EditTarget (`{kind:'base'} \| {kind:'stage', i}`) | Phase1(c) `SEL` |
| 補完 | The editor's input completion candidates | completion | Phase1(b) `attachAutocomplete` |
| 数値スクラブ | Adjusting a number by Alt+drag | numberScrub | Phase1(b) `Scrub` |
| プレビュー(試聴) | Playback via Web Audio, with Note / Frames / WT Position | preview / playback | Phase1(a) `#play` |
| エクスポート | Writing data out to a file the user keeps. The kind is carried by a modifier, never by `export` alone | export (`exportWavetableWav` / `exportWavetablePng` / `exportSnippets`) | Phase1(a) `#export`, `#exportpng`; SnippetModal Export |
| サービス | A use case: one composition of several logic/data calls, and the only entry point into the data-access layer | Service (`src/lib/services/`) | ADR-0002 |

Naming cautions:
- **"位相" is two-sensed.** Keep the stage operation **PhaserStage** and the
  harmonic quantity **phase** distinct in identifiers; never conflate them in
  diagrams or code. (The Japanese UI terms Phase式/Phaseステージ map to the
  code identifier PhaserStage.)
- The current base-editor identifier `AMP` is opaque. The canon is
  **Base / baseFormula** (Type A is 0→1, so replacing the identifier is fine).
- Booleans start with `is/has/can/should` (e.g. `isMuted`) — per Part 2.

### Retired terms

Terms whose concept no longer exists in the code. Kept so that older presets,
documents and commits remain readable. Never reuse a retired identifier for a
different concept.

| Term (日本語) | Was | Code identifier | Retired in | Why |
|----------------|-----|-----------------|-----------|-----|
| スキャン | A mode that auto-scans WT Position via an LFO during playback | scan | v0.2.0 | Unused. Its `onScanPos` callback was the only worklet → main channel; removing it made preview communication one-way. See ADR-0001. |

### Operating rules
- **Append-only.** When new code needs a new concept, register it here before
  use.
- **Renaming an existing term is a design change.** No silent paraphrasing.
- **Removing a term is also a design change.** Move the row to *Retired terms*
  with the version and the reason; do not delete it.

---

## Part 2: Naming Grammar (fixed — do not edit)

The ledger provides the vocabulary; this grammar provides the construction.
**Dictionary-style naming** — names whose meaning is clear on sight — makes
explanatory comments unnecessary. Follow this fixed
dictionary. The grammar applies **only to new and modified
code**; never mass-rename existing code.

### Verb dictionary (function names start with a verb used in this sense)
| Verb | Meaning |
|------|---------|
| get | synchronous, side-effect-free retrieval (returns what is at hand) |
| fetch | retrieval over the network |
| load | read from storage / file |
| save | write to persistence |
| create | bring a new entity into existence (an ID is born) |
| build | assemble from parts (pure, no side effects) |
| parse | string/external format → internal structure |
| format | internal structure → display string |
| to<X> | type/format conversion (pure; e.g. toDate, toJson) |
| validate | check and report violations |
| render | reflect onto the screen |
| handle | respond to an event (e.g. handleSubmit) |
| update | modify an existing entity |
| remove | take out of a collection (the entity remains) |
| delete | destroy the entity itself |
| find | look for one match (may not exist) |
| filter | return all matches |
| init | prepare for use / initialize |

### Modifier rules
- **Booleans** start with `is` / `has` / `can` / `should`
  (`isOpen`, `hasError`).
- **Numbers carry their unit in the name** (`timeoutMs`, `widthPx`,
  `delaySeconds`, `maxRetryCount`). Unit-less numeric names are forbidden.
- **Collections** are plural (`users`); keyed lookups are `xxxById`
  (`usersById`).
- **Never break symmetric pairs**: open/close, add/remove, start/stop,
  show/hide, begin/end. Do not swap one side for a different word.
- **Name length scales with scope**: `i` inside a loop is fine; abbreviations
  in module-level / exported names are not (except conventional ones like
  URL, ID).

### Project-specific idioms
Conventions that stem from the chosen tech stack.
- **Components**: `PascalCase.svelte` (one component per file). Non-component
  logic/util modules: `kebab-case.ts`.
- **State (Svelte 5 runes)**: `$state` for local mutable state, `$derived` for
  derived values (e.g. the Wavetable), `$effect` for side effects. No dedicated
  state library.
- **Event handlers**: `handleXxx` (e.g. `handleAddStage`); wired as Svelte 5
  attribute handlers (`onclick={handleAddStage}`).
- **shadcn-svelte** components live under `$lib/components/ui/`; app components
  under `$lib/components/`. Pure logic (parser/compiler/generator/exporter/seam)
  under `$lib/` as framework-agnostic TS (no Svelte imports in the logic layer).
- **Services** live in `$lib/services/` as framework-agnostic TS. They never
  import `app` — arguments in, values out. They are the only modules allowed to
  import `$lib/data/` (ADR-0002).
- **`data/` may use runes** where a seam has to be observable by the UI; such a
  file is named `*.svelte.ts` (e.g. `data/player.svelte.ts`, whose `isPlaying`
  is `$state`). The prohibition on Svelte imports applies to `logic/`, not
  `data/`.
- **Theme tokens**: color/spacing live as CSS variables in the shadcn theme layer
  (seeded from the original `:root` custom properties); Tailwind utilities reference
  them. Do not hardcode hex in components.
- **Boolean props/state**: `is/has/can/should` (per the modifier rules above).
