# Development workflow (phase6-workflow)

Scope (Phase 2 Axis B): **long-term growth**, **solo** developer, public web app,
backend none. Discipline weight = sustainable-but-solo: real tests + Biome
discipline + CI-ready, without team-ceremony (no mandatory PR review).
This is material for CLAUDE.md (Phase 9).

## Development purpose & philosophy
- **Why we build** (from Phase 2): make Serum 2's Formula input actually usable —
  an external editor that extends it (unlimited length, highlight/format/complete,
  visualization, preview, chain, snippets, sharing) and exports Serum-ready files.
- **What to prioritize**:
  1. **DSP fidelity.** The generated wavetable / spectrum / phase / export bytes
     must stay correct and Serum-compatible. Output parity is non-negotiable — it
     is the reason the tool exists.
  2. **Layer separation.** The logic layer (parser/compiler/fft/generator/exporter/
     completion/preset-seam) is **framework-agnostic TS with unit tests**; Svelte is
     the UI shell only; the data-access layer owns all serialization/persistence.
  3. **Appearance & behavior fidelity** to the current tool (the P7 gate enforces it).
  4. **Tokens over hardcode**; contract at the data-access seam; no dual sources of truth.
- **What to sacrifice**: premature features, speculative abstractions, heavy
  dependencies. YAGNI on features; provision only the foundations Phase 5 fixed.
- **Good code here** = pure, testable logic functions; a thin reactive UI shell;
  the canonical Preset shape at one boundary; theme tokens, not scattered hex.

## Development flow (5W1H)
- **Who**: solo developer/maintainer.
- **What**: unit of change = one component or one logic module (small, testable).
- **When**: implement → verify (typecheck + Biome + Vitest, and behavior for UI)
  → commit → push (CI runs) → integrate to main.
- **Where**: `main` is always releasable. Short-lived topic branches for anything
  non-trivial, merged back quickly (trunk-based, solo). No mandatory PR review;
  self-review the diff before merge.
- **Why**: solo + long-term → lightweight branch model, but automated verification
  (CI) substitutes for a second reviewer and protects DSP fidelity over time.
- **How**: see the cycle below.

```mermaid
flowchart LR
  Design["Design: check vs Phase 3 diagrams + Preset contract + ubiquitous ledger"]
  Impl["Implement: keep layers (logic = framework-agnostic TS; UI = Svelte shell)"]
  Test["Verify: pnpm typecheck + biome + vitest; UI = behavior checklist"]
  Commit["Commit (small, conventional message)"]
  Push["Push → CI (typecheck/lint/test)"]
  Merge["Merge to main (always releasable)"]
  Design --> Impl --> Test --> Commit --> Push --> Merge --> Design
  Test -- fail --> Impl
```

## Design / implement / test / release cycle
- **Design**: before a change, check it against the Phase 3 diagrams (layer +
  dependency direction), the canonical `Preset`/`Stage`/`Snippet` shapes (Diagram 2),
  and the ubiquitous ledger (register new terms first). New concept → add to
  `ubiquitous.md` before coding.
- **Implement**: preserve the 3-layer separation and dependency direction (UI →
  logic → data-access seam; UI never touches serialization). Logic layer has **no
  Svelte imports**. Canvas/Audio driven imperatively via bound refs. Follow the
  Part-2 naming grammar + stack idioms.
- **Test / verify**:
  - Logic layer: **Vitest unit tests**. Where feasible, assert output **parity
    against the origin implementation** for the same inputs (parser/compiler/fft/
    generate/exporter/preset-seam) — this locks DSP fidelity.
  - UI shell: exercise the **Phase 1 behavior checklist** on the dev server.
  - Every change: `pnpm typecheck` (svelte-check/tsc) + `pnpm biome check` +
    `pnpm test` green before commit.
- **Release**: scope ends at "dev server runs + static build succeeds". `main`
  stays releasable; actual deploy (static host) is post-handoff (CLAUDE.md notes it).

## CI (kept as scaffolding for handoff)
- CI-ready per user choice. A GitHub Actions workflow (or equivalent) runs on push:
  `pnpm install` → `pnpm typecheck` → `pnpm biome ci` → `pnpm test`. Phase 9
  documents it and leaves the workflow file as a recommended template; enabling it
  on a specific host is post-handoff.

## How Phase 7 will proceed (implementation order + verification)
Foundation-first, bottom-up by dependency (Diagram 1). backend none → no Phase 8,
no contract-finalization step.

1. **Scaffold** per Phase 5 commands (Vite+Svelte-TS, Tailwind v4, shadcn-svelte
   init, Biome, Vitest, pnpm). Establish `$lib/` layer structure + `$lib` alias.
   Seed the shadcn theme tokens from the current `:root` custom properties.
2. **Logic layer (framework-agnostic TS) + tests first** — port and unit-test the
   pure modules: FormulaParser, FormulaCompiler, fft, WavetableGenerator,
   FormulaFormatter, CompletionProvider, SerumExporter, PresetBuilder. Parity tests
   vs origin where feasible.
3. **Data-access layer** — PresetSerializer (the canonical seam from P4), PresetStore,
   SnippetStore, FileIO, ShareLink, WavetablePlayer (Web Audio).
4. **UI shell (Svelte)** bottom-up — Canvas visualizers (FrameWaveform/Overview3D/
   Spectrum/Phase via refs) → FormulaEditor + Autocomplete → StageRow/ChainView →
   PreviewControls/ExportControls → PresetBar → SnippetDictionaryModal (shadcn dialog).
   Theme shadcn to **reproduce the current bespoke look**.
5. **Wire + verify (P7 gate)**: `pnpm dev` starts; the reproduced frontend passes the
   Phase 1 behavior checklist (all 40 items); agent runs machine checks + generates a
   compare view; **user confirms visuals/interaction**. Record any accepted deviation
   before passing. On pass: commit `h2p: P7 gate passed`, record hash in gates.

Completion of each unit maps to: logic modules → tests green; UI components → their
behavior-checklist items pass on the dev server.
