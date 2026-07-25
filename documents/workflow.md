# Development workflow

Solo, long-term growth. Sustainable but not heavy discipline. 日本語版:
`ja-JP/workflow.md`.

## Philosophy
- **DSP fidelity first.** The generated waveform/spectrum/phase/export bytes must
  be correct and Serum-compatible. Any change to output must pass the parity tests.
- **Layer separation**: state → services → data, with `logic/` as a
  dependency-free pure core; services are the only importer of `data/`, and
  data-access owns serialization (ADR-0002).
- **Appearance & behavior fidelity**, tokens over hardcode, one contract canon,
  no dual maintenance.
- Sacrifice: premature features, speculative abstractions, heavy deps (YAGNI).

## Flow (5W1H)
- **Who**: solo. **What**: unit of change = one component / one logic module (small).
- **When**: implement → verify (types + Biome + Vitest; UI = behavior) → commit →
  push (CI) → main.
- **Where**: `main` is always releasable. Short-lived topic branches for anything
  non-trivial. No mandatory PR (self-review).
- **Why**: solo + long-term → lightweight branching + automated verification (CI)
  stands in for a second reviewer.

```mermaid
flowchart LR
  Design["Design: check vs arch diagrams + Preset contract + term ledger"]
  Impl["Implement: keep 3 layers (logic=pure TS / UI=Svelte)"]
  Test["Verify: pnpm check + biome + vitest / UI=behavior"]
  Commit["Commit (small)"]
  Push["push → CI (typecheck/lint/test)"]
  Merge["merge to main (always releasable)"]
  Design --> Impl --> Test --> Commit --> Push --> Merge --> Design
  Test -- fail --> Impl
```

## PDCA cycle
- **Design**: check against the architecture diagrams (layers + dependency
  direction), the canonical `Preset`/`Stage`/`Snippet` shapes, and the term
  ledger. Register a new concept before using it.
- **Implement**: preserve the 3 layers and dependency direction. No Svelte
  imports in logic. Follow the naming grammar.
- **Test**: Vitest for the logic layer; where feasible, lock DSP fidelity by
  parity against origin output. UI: the behavior checklist
  (`behavior-checklist.md`). Every change: `pnpm check` + `biome` + `test` green.
- **Release**: up to "dev server runs + static build succeeds". Deploy is
  post-handoff.

## CI
On push: `pnpm install → typecheck → biome ci → test`. Add the workflow file when
adopting CI (kept as a template).
