# ubiquitous.md — canonical language of the project

This file is the project's **canon of meaning and naming** — the single source
of truth for terminology. Diagram element names, code identifiers, and document
terms all follow it. Canonical notation is **English** (the rest of `docs/` is Japanese and
references this file rather than duplicating it). The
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
| ステージ(段) | One processing unit of the chain: `{ type, src, isMuted, output? }` | Stage | Phase1(c) CHAIN element; contract Stage |
| ミュート | The state of a stage being temporarily excluded from processing | isMuted | Phase1(c) `mute` |
| ウェーブテーブル | The multi-frame waveform table; the final product of generation | Wavetable | Phase1; title |
| フレーム | One slice of the wavetable (a single waveform); position is y/z | Frame | Phase1(a) `#frames`, `#pos` |
| 倍音 | A harmonic component handled by additive/FFT; numbered q (amplitude) / p (phase) | Harmonic (q / p) | footer; Phase1(f) |
| スペクトル | The amplitude distribution over harmonics (chroma view) | Spectrum | Phase1(a) `#spec` |
| 位相(量) | The phase angle of each harmonic (cycles 0..1). Distinct from the PhaserStage operation | phase | Phase1(a) `#phasec` |
| シード | The RNG seed for rand()/rrnd(); the key to reproducibility | seed | Phase1(c) `SEED`; `#reseed` |
| プリセット | The unit of save/share: `{ name, base, chain, output? }` | Preset | contract Preset; Phase1(f) |
| プリセット名 | The optional name of a preset | presetName | Phase1(a) `#presetName` |
| スニペット | A reusable formula fragment insertable via completion: `{ label, insert, tags? }` | Snippet | Phase1(a) `DEFAULT_SNIPPETS` |
| スニペット辞典 | The user's collection of snippets (persisted in localStorage). A management surface only — it never inserts | SnippetDictionary | Phase1(f) `userSnippets` |
| スニペットタグ | A free label a user puts on a snippet to say what it is *for*. Lowercased identifier (`[a-z][a-z0-9_]*`), several per snippet. Purpose only: a snippet's variable space is derivable from its text and is deliberately not a tag | SnippetTag (`Snippet.tags`) | v0.6.0; [`snippets-classified-by-tags`](codifier/index.html#snippets-classified-by-tags) |
| エディタ | The single editing surface for the currently selected formula; it appears inline in whichever row is expanded | Editor | Phase1(a) `#advLayers`; current `makeEditor` |
| 編集対象 | Which row is expanded into the Editor (Base or a specific Stage), or nothing at all while a stage is being dragged. Exactly one row is open otherwise — [`editor-opens-in-selected-row`](codifier/index.html#editor-opens-in-selected-row) / [`chain-reorder-uses-dnd-kit`](codifier/index.html#chain-reorder-uses-dnd-kit) | EditTarget (`{kind:'base'} \| {kind:'stage', i} \| {kind:'none'}`) | Phase1(c) `SEL` |
| 補完 | The editor's input completion candidates | completion | Phase1(b) `attachAutocomplete` |
| 数値スクラブ | Adjusting a number by Alt+drag | numberScrub | Phase1(b) `Scrub` |
| プレビュー(試聴) | Playback via Web Audio, with Note / Frames / WT Position | preview / playback | Phase1(a) `#play` |
| エクスポート | Writing data out to a file the user keeps. The kind is carried by a modifier, never by `export` alone | export (`exportWavetableWav` / `exportWavetablePng` / `exportSnippets`) | Phase1(a) `#export`, `#exportpng`; SnippetModal Export |
| サービス | A use case: one composition of several logic/data calls, and the only entry point into the data-access layer | Service (`src/lib/services/`) | [`ui-reaches-data-through-services`](codifier/index.html#ui-reaches-data-through-services) |
| 変数空間 | The set of variables a formula may reference. Exactly three, mutually exclusive; a formula belongs to one of them. Chain stages carry it as their type; Base derives it (Base is never `phase`) | FormulaSpace (`'wave' \| 'spectrum' \| 'phase'`) | v0.4.0; [`formula-space-derived-not-declared`](codifier/index.html#formula-space-derived-not-declared) |
| Waveステージ / Wave式 | A stage in the `wave` space: receives the previous sample as `in` and maps it (variables `x` `w` `y` `z` `in`) | WaveStage (`type:'wave'`) | v0.4.0; [`formula-space-derived-not-declared`](codifier/index.html#formula-space-derived-not-declared) |
| Spectrumステージ / Spectrum式 | A stage in the `spectrum` space: receives a harmonic's magnitude as `in` and maps it (variables `q` `y` `z` `in`) | SpectrumStage (`type:'spectrum'`) | v0.4.0; [`formula-space-derived-not-declared`](codifier/index.html#formula-space-derived-not-declared) |
| Phaseステージ / Phase式 | A stage in the `phase` space: receives a harmonic's phase as `in`; its output replaces the phase, in cycles, sine basis (v0.9.0 §6; adding is written `in+…`) (variables `p` `y` `z` `in`) | PhaseStage (`type:'phase'`) | v0.4.0; [`formula-space-derived-not-declared`](codifier/index.html#formula-space-derived-not-declared) |
| 空間の導出 | Reading a formula's FormulaSpace out of its source text (`p`→phase, `q`→spectrum, `x`/`w`→wave). Returns nothing when the text carries no such variable | getFormulaSpace | v0.4.0; [`formula-space-derived-not-declared`](codifier/index.html#formula-space-derived-not-declared) |
| 出力の扱い | How one formula's output is taken: as it is (`raw`), clamped to the range Serum 2 clamps that space to (`clamp`: wave −1..1, spectrum/phase 0..1), or scaled so its largest value over all frames is 1 (`normalize`). Each Stage, the Base and the final Out carry one; absent means the default (wave normalize, spectrum/phase raw, Out normalize) | OutputMode (`'raw' \| 'clamp' \| 'normalize'`), `Stage.output`, `Preset.output` (`SignalOutputs { base?, out? }`), OutputModeSwitch | v0.9.0 §6 |
| 最終出力(Out) | The table after Base and every stage, which is shown, played and exported; its mode sets its size: Clamp or Normalize only, since a raw Out would only repeat the last formula's own mode | Out (`SignalOutputs.out`, `OutMode` = `'clamp' \| 'normalize'`, `DEFAULT_OUT`) | v0.9.0 §6 |

Naming cautions:
- **A space name alone is the quantity; suffixed with `Stage` it is the段.**
  `spectrum` / `phase` are the harmonic amplitude and angle (rows above);
  `SpectrumStage` / `PhaseStage` are the chain units that rewrite them. The
  three views (`WaveView` / `SpectrumView` / `PhaseView`) show the quantities,
  and each stage kind rewrites exactly the one its name shares — that pairing
  is the point of the naming, so never drop the `Stage` suffix to "shorten" it.
- **`p` and `q` are the same quantity under two names** — the harmonic index;
  the compiler puts them in one eval slot. They differ only in which space
  claims them, which is precisely what makes the space derivable from the text.
- The current base-editor identifier `AMP` is opaque. The canon is
  **Base / baseFormula** (Type A is 0→1, so replacing the identifier is fine).
- Booleans start with `is/has/can/should` (e.g. `isMuted`) — per Part 2.
| キット | The app's own component layer between the shadcn-svelte primitives (`components/ui/`) and the screens. A part goes here only when it carries a rule or a different structure; a purely visual difference is a variant/size on the primitive instead | kit (`components/kit/`) | v0.8.0 stage 5 |
| 空間バッジ | The badge showing a formula's variable space in its colour. Display-only on Base; on a stage, clicking cycles the space | SpaceBadge | v0.8.0 stage 5; current `.summary-badge` |
| タグチップ | A round label for one snippet tag. Toggles on/off when it has a handler, display-only otherwise | TagChip | v0.8.0 stage 5; current `.snip-chip` |
| フィールド | A label over one control (bound by `id`) or over a group of controls (no `id`) | Field | v0.8.0 stage 5; current `.ctl` / `.snip-field` |
| 再生ボタン | The round button that toggles preview playback; its name is `Play` or `Stop` | PlayButton | v0.8.0 stage 5; current `#play` |
| 書き出しボタン | A button that exports the wavetable in one format: an icon for the kind of file and a tag for the extension | ExportButton | v0.8.0 stage 5; current `.export-btns .btn` |
| 和音キー | One pitch-class key of the chord legend, coloured from its pitch's hue; toggles whether that pitch is a chord tone | ChordKey | v0.8.0 stage 5; current `.legend .key` |
| テーマ | A named set of the CSS variables for colour, radius, shadow and line width, worked out from one ThemeSpec by `deriveThemeVars`; built-in and user themes take the same path. A theme has no light or dark: colours never switch on it (no `.dark` class, no `color-scheme`), and the browser's preference is never read. Text size and layout are not part of it | Theme, ThemeId (`'default' \| 'manuscript' \| 'skeuo' \| 'brutal'`), `[data-theme="<id>"]` in `app.css` | v0.8.0 stage 8 |
| テーマ選択 | The header select that switches the theme, each option drawn with its palette swatch; the choice is saved and restored on the next visit | ThemeSelect, `formulaLab.theme.v1` | v0.8.0 stage 8 |
| ユーザー定義のテーマ | A theme the user made: seven colours (background, panel, line, text, primary, accent, secondary), the tone (lightness, chroma) of the meaning colours, plus the text on the primary colour (Contrast: auto / white / black) and texture (radius, line width, shadow and its colour, and whether filled buttons get an outline). Every other colour is derived from these. Written inline on `<html>` instead of a `[data-theme]` block | CustomTheme (`id: 'custom:<n>'`), ThemeSpec, ThemeTone, `formulaLab.customThemes.v1` | v0.8.0 stage 9 |
| テーマのパネル | The panel that makes or edits a user theme. It sits over the screen without being modal, and the page shows the draft while it is edited; Cancel puts the previous theme back | ThemeEditor | v0.8.0 stage 9 |
| テーマファイル | A user theme exported as JSON; importing it adds a new user theme | `{ format: 'formula-lab.theme', version: 1, theme: ThemeSpec }`, `<name>.formula-theme.json` | v0.8.0 stage 9 |

### Retired terms

Terms whose concept no longer exists in the code. Kept so that older presets,
documents and commits remain readable. Never reuse a retired identifier for a
different concept.

| Term (日本語) | Was | Code identifier | Retired in | Why |
|----------------|-----|-----------------|-----------|-----|
| スキャン | A mode that auto-scans WT Position via an LFO during playback | scan | v0.2.0 | Unused. Its `onScanPos` callback was the only worklet → main channel; removing it made preview communication one-way. See [`playback-runs-in-audioworklet`](codifier/index.html#playback-runs-in-audioworklet). |
| Filterステージ / Filter式 | A stage that received the previous waveform as `in` and transformed it; time domain without `q`, FFT-bin domain with it | FilterStage (`type:'filter'`) | v0.4.0 | One term covered two variable spaces, so the row could not say which one it was in — the defect v0.4.0 exists to fix. Split into **WaveStage** and **SpectrumStage**. The serialized value `'filter'` is rejected on load, not remapped. See [`formula-space-derived-not-declared`](codifier/index.html#formula-space-derived-not-declared). |
| Phaseステージ / Phase式 | A stage that adds φ(p) to each harmonic's phase | PhaserStage (`type:'phaser'`) | v0.4.0 | Renamed to **PhaseStage** (`type:'phase'`). "Phaser" names an established all-pass comb effect, which this is not; with the space names in place, the `Stage` suffix now carries the disambiguation the old spelling was doing. See [`formula-space-derived-not-declared`](codifier/index.html#formula-space-derived-not-declared). |
| スニペット分類 | The category enum of a snippet: `basic / spectrum / modulator / additive / q-map / phase` | SnippetCategory (`SNIPPET_CATEGORIES`) | v0.6.0 | Replaced by **SnippetTag**. A fixed enum decides the six purposes on the user's behalf, and one of the six was never used by any snippet. The obvious replacement — classifying by the derivable variable space — is rejected in [`snippets-classified-by-tags`](codifier/index.html#snippets-classified-by-tags). Old values are dropped on load, not remapped. |
| スニペット挿入指定 | Where the caret lands, or what gets selected, right after a snippet is inserted | `Snippet.sel` / `Snippet.caret` | v0.6.0 | Removed with the rewrite of `DEFAULT_SNIPPETS`; the offsets were hand-counted per formula. `Completion.caret` survives — function completions (`sin()`) still place the caret inside the parens — but `Completion.sel` had no other producer and went with it. |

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
  import `$lib/data/` ([`ui-reaches-data-through-services`](codifier/index.html#ui-reaches-data-through-services)).
- **`data/` may use runes** where a seam has to be observable by the UI; such a
  file is named `*.svelte.ts` (e.g. `data/player.svelte.ts`, whose `isPlaying`
  is `$state`). The prohibition on Svelte imports applies to `logic/`, not
  `data/`.
- **Theme tokens**: color/spacing live as CSS variables in the shadcn theme layer
  (seeded from the original `:root` custom properties); Tailwind utilities reference
  them. Do not hardcode hex in components.
- **Boolean props/state**: `is/has/can/should` (per the modifier rules above).
