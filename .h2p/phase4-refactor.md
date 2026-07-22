# Phase 4 — structural refactoring (Type A)

Scope agreed with the user: **焦点案 — contract alignment (#1) + constant naming
(#2)**. Layer split / state consolidation / a11y / i18n (#3, #4) are deferred to
Phase 7 (done once in the target tech; doing them in the throwaway single-file
HTML is double-work + gate risk). No technology migration here — plain
HTML/CSS/JS only. Features, appearance, and behavior unchanged.

Working file: `.h2p/source/refactored/formula_lab.html` (originals untouched).

---

## Divergence list — corrected

### C1. Preset contract fragmentation → single canonical shape at the data-access seam
- **Intent (P2 契約引き上げ / P3 Diagram 1)**: one canonical serialized
  `Preset { formatVersion, name, base, chain:[{type:'filter'|'phaser', src,
  isMuted}] }`; only the data-access layer knows the serialized shape; the
  domain code stays ignorant of it.
- **Before**: the same "preset" was serialized three subtly different ways —
  file/hash payload `{format,version,name,base,chain}` with `mute` and
  `type:'filter'|'phase'`; localStorage v2 `{base,chain}` (no version). Each of
  the 4 boundary functions carried its own inline filter/normalize/map.
- **How**: introduced a **DTO⇄domain seam** — pure helpers next to the
  persistence code:
  - `toStoredStage` / `toStoredChain`: internal `{type:'phase'|'filter', mute}`
    → canonical `{type:'phaser'|'filter', isMuted}`.
  - `fromStoredStage` / `fromStoredChain`: **canonical only**
    (`'phaser'`/`'filter'`, `isMuted`) → internal shape; rejects anything else.
  - `PRESET_FORMAT_VERSION = 1`.
  The 4 boundary functions now route through these: `saveFormulas` +
  `presetPayload` emit canonical (`formatVersion`, `phaser`, `isMuted`);
  `loadFormulas` + `parsePreset` accept canonical only.
- **Legacy support removed (user-directed)**: per the user, carrying legacy
  compatibility defeats the purpose of the Phase 4 canonicalization. Removed:
  the legacy-input branches in `fromStoredStage` (`'phase'`/`'in'`/`mute`), the
  v1 store migration (`formulaLab.formulas.v1` `{amp,phase}`) in `loadFormulas`,
  the boot-time v1 cleanup, and the now-unused `FORMULA_STORE_KEY_V1`.
  **Behavior deviation from the original**: presets saved in the old format
  (legacy chain fields, or the v1 store) no longer load. Recorded in
  `state.md` `approved_deviations`.
- **Behavior otherwise preserved**: internal chain objects, `generate`,
  `compile`, and all UI code are **untouched** (still use `'phase'`/`mute`).
  This keeps the "only data-access knows serialization" rule from Diagram 1.
- **Still open (flagged, not changed)**: the *snippet* subsystem keeps its own
  legacy alias `category:'filter'→'additive'` (separate from the preset format).
  Left as-is pending the user's word.
- **Why not the internal rename too**: the `'phase'` token is overloaded (stage
  type vs snippet category `'phase'` vs compile mode vs `PHASE_VARS`);
  renaming it across ~15 domain sites is high blast-radius churn that Phase 7's
  rewrite discards anyway. The contract is the *serialized* shape, and that is
  now canonical.
- **Verification**: seam round-trip + legacy-normalization + invalid-drop checks
  pass (`scratchpad/seam_check.mjs`); in-page round-trip confirmed in Chrome.

### C2. Magic constants / hardcoded tokens → named (foundations A)
- **CSS design tokens**: added `--inset:#0b0a12` (the recurring inset-well /
  canvas background, 11 uses) and `--accent-grad:linear-gradient(135deg,
  #7c5cff,#a44cf0)` (primary/active gradient, 3 uses) to `:root`; replaced the
  literal occurrences. **Pixel-identical** (same values), zero render change.
  Left `#0b0a12cc` (one-off with alpha) and the JS color string in
  `applyKeyStyle` as-is (out of CSS-token scope).
- **JS**: named `AUDIO_BLOCK_SIZE = 2048` (ScriptProcessor buffer, conceptually
  independent of `N`); added a clarifying comment to the already-named
  `N=2048, BINS=512`. Most numeric constants were **already named**
  (`N`, `BINS`, `W`, `H`), so this pass is deliberately small.

---

## Not done here (handed to Phase 7)
- #3 Layer extraction into modules, state consolidation (globals+DOM → state
  management) — needs module/build; Phase 7.
- #4 a11y/semantic pass, i18n string externalization — needs the target
  framework/mechanism; Phase 7. (Recorded in state backlog.)
- Internal `'phase'`→`'phaser'` / `mute`→`isMuted` rename in domain code —
  intentionally not done (see C1 "Why not"). The ledger + contract already
  specify the target names for Phase 7.

## Gate
See `state.md` gates. Machine checks by the agent; final visual/interaction
confirmation by the user via `.h2p/review/p4-compare.html`.
