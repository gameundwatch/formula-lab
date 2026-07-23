# Requirements

The intent, scope, and data contracts the migration started from. Features are
unchanged from the original HTML prototype. 日本語版: `ja-JP/requirements.md`.

## 5W1H

- **Why**: an external editor that **extends Serum 2's Formula text input and
  raises its usability**. Serum's built-in Formula field has a poor editing
  experience (character limit; no highlighting/completion/visualization/preview/
  chaining). This tool extends it with an unlimited editing surface, highlight/
  format/complete/number-scrub, waveform/spectrum/phase/3D-overview
  visualization, Web Audio preview, a Filter/Phaser chain, a snippet dictionary,
  and preset sharing — then exports Serum-readable files (`.wav` with a clm
  chunk / `.png` for Image Import).
- **Who**: a public web app. Serum 2 users comfortable with formula expression
  (harmonics, additive synthesis, FFT, phase). Single role. Japanese UI.
- **What (MVP core)**: (1) edit the Base formula, (2) Chain (Filter/Phaser
  stages), (3) wavetable generation (FFT/additive/time-domain), (4) four
  visualizations, (5) Web Audio preview, (6) Serum export. Plus: snippet
  dictionary, preset save/load/URL-share.
- **When/Where**: desktop browser, canvas-heavy, a tool launched ad hoc during
  sound-design sessions.
- **How**: write a formula / insert a snippet → re-evaluate → verify via
  visualization + preview → stack transforms in the chain → export to Serum, or
  share the preset.

## Scope

- **backend: none** — zero server communication, fully client-side. Persistence
  via localStorage; sharing via URL hash + clipboard.
- **Maintenance horizon: long-term growth.** The layer count stays at three; the
  build depth and workflow strictness scale up. Priorities: TypeScript, typed
  contracts, i18n readiness, a11y, layer separation, testability, performance
  seams.

## Data contracts

No API endpoints (backend none). Local persistence / sharing / export shapes are
organized as **honest resource representations**; only the data-access layer
knows serialization.

### Preset (canonical representation)
- Shape: `{ formatVersion: number, name: string, base: string, chain: Stage[] }`
- Serializations (pure functions over the single `Preset` type):
  - File JSON (`.json` download/upload)
  - Share URL: `#p=<base64url(JSON)>`
  - localStorage working state (`formulaLab.formulas.v2`) = `{ base, chain }`
- The three FE-scattered representations were unified into one `Preset` type.

### Stage (one chain stage)
- Shape: `{ type: 'filter' | 'phaser', src: string, isMuted: boolean }`
- Internal and serialized forms are both canonical and identical. Legacy forms
  (`'phase'`/`mute`) are unsupported.

### Snippet / SnippetDictionary
- Snippet: `{ label, category, insert, sel?, caret? }` (label is a typable id)
- Dictionary envelope: `{ format: 'formula-lab.snippets', version: 1,
  snippets: Snippet[] }`
- localStorage: `formulaLab.userSnippets.v1`

### Wavetable (generated result — internal, not persisted)
- Logical shape: `{ frames, spectra, phases, isSpectral }`. The central data the
  visualizers/preview/export read. Not a persistence target.

### Export formats (Serum interop)
- `.wav`: PCM with Serum's `clm` chunk (frame length 2048).
- `.png`: 2048×256, luminance = amplitude, top row = frame 0 (Serum Image
  Import spec).

## Out of scope (future work)
Cloud save / accounts / sharing server, translation catalogs + language switch,
AudioWorklet migration, CDN self-hosting, responsive expansion are out of the
current scope. See `../issues.md`.
