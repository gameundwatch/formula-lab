# Issues & deferred work

A ledger of known problems and deliberately-deferred improvements. Because the
h2p migration keeps behavior unchanged (First Principle), items here are picked
up **post-handoff** (under CLAUDE.md). The migration does not solve them
directly, but it **provisions the seams** that make them cheap to start (see each
entry's "provisioned seams"). 日本語版: `ja-JP/issues.md`.

Notation: one entry = one heading. `status: deferred | in-progress | done`.
Append over time.

---

## Priority: high

### ISSUE-001 — Audio drops out during rapid scrubbing while playing
- **symptom**: while playing, changing a value quickly (Alt+drag number scrub)
  makes the audio glitch/click.
- **repro**: during playback, drag a Base/Chain number continuously.
- **root cause (not FFT speed)**: **main-thread contention**.
  1. The preview audio callback `ScriptProcessorNode.onaudioprocess` runs on the
     **main thread** (deprecated API).
  2. Each scrub re-compiles → runs `generate()` (up to 256×2048 + several FFTs)
     **synchronously on the main thread**.
  3. While generate runs tens of ms, the audio callback starves → buffer
     underrun. A 2048-sample buffer ≈ 46 ms at 44.1 kHz, so a 20–40 ms block is
     already in underrun territory.
  4. During drag, every pointermove regenerates fully (no throttle).
- **why NOT a DSP library (dsp.js etc.)**: it would only replace the FFT; the
  structure where generate blocks the main thread is unchanged → the dropout
  remains. dsp.js is unmaintained, untyped, a comparable radix-2 with little
  speed gain, and swapping it only breaks DSP parity (fidelity). Rejected.
- **proposed fix (thread separation, not "make it lighter"; in order of impact)**:
  1. **AudioWorklet (most effective)**: move audio to a dedicated thread; no
     dropouts when the main thread is busy. Deliver new tables via postMessage
     transfer and **keep playing the old table until the new one arrives** (no
     dropout, only a small latency before the change is audible).
  2. **`generate()` in a Web Worker**: move heavy compute off the main thread
     (pure function + Float32Array output → transferable).
  3. **Throttle/coalesce the scrub**: rate-limit pointermove to animation frames
     (optionally a lower frame count during drag, full on release).
- **provisioned seams (prepared by the migration)**:
  - `generate()` is framework-agnostic pure TS with Float32Array output →
    **Worker-ready as-is**.
  - the audio engine `WavetablePlayer` is isolated in the data-access layer →
    **an AudioWorklet swap touches neither UI nor logic**.
- **scope**: post-handoff (behavior improvement = outside the First Principle).
  h2p decision = **A (faithful reproduction, fix later)**.
- **priority**: high (directly affects usability)
- **decision**: [`playback-runs-in-audioworklet`](codifier/index.html#playback-runs-in-audioworklet) — v0.2.0 ships fix #1
  only; the Worker (#2) and scrub throttling (#3) are explicitly out of scope.
- **closure condition**: behavior-checklist item 41 (no dropout while Alt+dragging
  a number during playback).
- **2026-12-09**: item 41 recorded as manually verified by the user (verification date unknown).
- **status**: done (v0.2.0)

---

## Priority: medium

### ISSUE-002 — No preview sound in Safari (ScriptProcessorNode) ★needs AudioWorklet
- **symptom**: in Safari (WebKit), ▶Play produces **no sound**. Chrome/Chromium
  works. (Confirmed 2026-07-23, on-device test by the user.)
- **root cause**: Safari's **ScriptProcessorNode (deprecated API) is unreliable**
  — onaudioprocess may not fire / stay silent. The standard mitigations below
  did **not** resolve it in Safari:
  1. call `resume()` inside the gesture and await it (→ fixed Chrome)
  2. build the audio graph synchronously in the gesture (before `await`)
  3. unlock with a silent 1-frame BufferSource
  All help Chrome, but Safari's issue is ScriptProcessorNode itself, so these do
  not cure it.
- **fix (reliable)**: **migrate to AudioWorklet** (same as ISSUE-001 fix #1).
  AudioWorklet is stable in Safari and also resolves the dropout (ISSUE-001).
- **note**: the origin `origin/formula_lab.html` uses the same
  ScriptProcessorNode, so this Safari limitation is likely **shared with the
  origin (not a migration regression)**.
- **scope**: post-handoff (audio-engine change). Works in Chromium for now;
  deferred by the user's call.
- **priority**: high (Safari support blocker)
- **decision**: [`playback-runs-in-audioworklet`](codifier/index.html#playback-runs-in-audioworklet)
- **closure condition**: behavior-checklist item 22. **Not verifiable in CI** —
  stays open until a real Safari device is exercised via
  `pnpm build && pnpm preview --host`.
- **2026-07-30 (v0.5.1)**: ran `playwright test --project=webkit` locally on
  macOS. **It passed** — `e2e/audio-worklet.spec.ts` (real click on Play →
  `addModule` resolves → an `AudioWorkletNode` is constructed →
  `AudioContext.state === 'running'`, with no failed same-origin response and no
  console error). The import/reload specs are green too; the two export specs
  skip (blob downloads are unreliable in Playwright WebKit).
  But **Playwright's WebKit is not Safari** (an engine build; headless output is
  silent, so "was there sound" cannot be asserted). The closure condition above
  stays.
- **2026-12-09**: item 22 recorded as verified by the user on a real Safari device
  (verification date unknown).
- **status**: done (v0.2.0; resolved together with ISSUE-001 by the
  AudioWorklet migration)

### ISSUE-003 — CSP: `new Function` requires `unsafe-eval`
- Formulas are evaluated by codegen (`new Function`). Fast, but a public web app
  then needs CSP `script-src 'unsafe-eval'` → weaker XSS defense (the eval'd
  string is a validated-AST product, so real risk is limited).
- **option**: to harden CSP, switch to a closure-tree interpreter (no eval, a few
  times slower).
- **status**: deferred (keep `new Function` for now)

### ISSUE-004 — i18n: strings are hardcoded Japanese
- The migration covers only "string-externalization readiness". Translation
  catalogs + a language switch are features, not implemented.
- **Resolution (v0.5.0)**: **won't-do**. No i18n. Music gear is rarely labelled
  in anything but English, so localizing the UI buys nothing. Instead the UI
  dropped Japanese entirely and **hardcodes English** — no catalog, no `t()`
  (with one language, indirection is all it would add). The five footer help
  lines were removed outright: the people who use this tool already know that
  material. `frontend/src` is English throughout — UI strings and comments
  alike — as a convention, with no CI check behind it. v0.5.0 added a grep for
  Japanese codepoints; v0.6.0 removed it. Once the UI was English there was
  little regression left to watch for, and the grep could not tell a UI string
  from a comment, so it policed the source rather than the shipped UI it named.
- **Left as future work**: Reference dock / English README → `docs/milestones/unassigned.md`
- **status**: done (v0.5.0)

---

## Priority: low

### ISSUE-005 — Self-host CDN assets (fonts/icons)
- Google Fonts / Font Awesome are loaded from CDNs. Worth self-hosting for
  offline/privacy/availability.
- **status**: deferred

### ISSUE-006 — Zod for import validation
- Hand-written validators suffice today. Consider Zod if the import / trust
  boundary grows.
- **status**: deferred

### ISSUE-007 — Responsive / mobile support
- Desktop-first layout today. Mobile expansion is unimplemented (a later feature).
- **status**: deferred

### ISSUE-008 — Redesign the snippet dictionary categories
- Current categories: `basic / spectrum / modulator / additive / q-map / phase`
  (`SNIPPET_CATEGORIES`, `frontend/src/lib/data/snippet-store.ts`).
- Problem: the granularity/naming does not match real use. E.g. `modulator` is
  defined in `SNIPPET_CATEGORIES` but has no entry in `DEFAULT_SNIPPETS` (unused);
  the spectrum / additive / q-map boundaries are fuzzy and hard to search by goal.
- **Resolution (v0.6.0)**: the system was not redesigned — the **axis was removed**.
  Categories are replaced by free tags (`Snippet.tags`), because a fixed enum
  decides the six purposes on the user's behalf and purpose differs per user.
  Old values are dropped on load rather than remapped (the storage key stays).
  The seemingly obvious alternative — classifying by the derivable variable
  space — is rejected in [`snippets-classified-by-tags`](codifier/index.html#snippets-classified-by-tags).
- **status**: done (v0.6.0)

### ISSUE-009 — Completion does not filter snippets by variable space
- Symptom: `refresh()` in `autocomplete.svelte.ts` filters *variables* by the
  target's `vars` set but lets **snippets through untouched** (its own comment:
  "functions, consts and snippets remain"). Editing a Wave stage therefore hides
  `q` from the candidates while still offering a snippet whose body is
  `min(1,8/q)^.5`. Inserting it is a parse error.
- The completion popup is the only surface that inserts, so this is the **only
  place a wrong-space snippet actually bites**.
- Fix: the space is derivable via `getFormulaSpace`, and "not allowed in Base" is
  the presence of `in` ([`snippets-classified-by-tags`](codifier/index.html#snippets-classified-by-tags)). One more condition in the `refresh()` filter.
- **Why not in v0.6.0**: it is a behaviour change separate from the
  classification rework; bundling them would make one diff argue two cases.
- **priority**: low
- **status**: deferred

---

## Roadmap-level (features; separate track, tied to the CLAUDE.md roadmap)
- Cloud save / accounts / snippet-sharing server: when added, the data-access
  seam is the swap point (promote to a mock backend). Outside h2p scope.
