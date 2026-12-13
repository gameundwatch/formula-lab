# Development workflow

Solo, long-term growth. Sustainable but not heavy discipline. 日本語版:
`ja-JP/workflow.md`.

## Philosophy
- **DSP fidelity first.** The generated waveform/spectrum/phase/export bytes must
  be correct and Serum-compatible. Any change to output must pass the parity tests.
- **Layer separation**: state → services → data, with `logic/` as a
  dependency-free pure core; services are the only importer of `data/`, and
  data-access owns serialization ([`ui-reaches-data-through-services`](codifier/index.html#ui-reaches-data-through-services)).
- **Appearance & behavior fidelity**, tokens over hardcode, one contract canon,
  no dual maintenance.
- Sacrifice: premature features, speculative abstractions, heavy deps (YAGNI).

## Flow (5W1H)
- **Who**: solo. **What**: unit of change = one component / one logic module (small).
- **When**: implement → verify (types + Biome + Vitest; UI = behavior) → commit →
  push (CI) → main.
- **Where**: `main` is always releasable and never committed to directly. Every
  change goes on a typed branch (`feature/` `docs/` `hotfix/` `chore/`); the rules
  are in `RULES.md` "Git". No mandatory PR (self-review).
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
  See "Two runners" below for what goes to Playwright instead.
- **Release**: up to "dev server runs + static build succeeds". Deploy is
  post-handoff.

## Two runners: Vitest and Playwright (v0.5.1)

- **Pure functions of the logic layer, and state units → Vitest** (`src/**/*.test.ts`,
  jsdom). This is where DSP fidelity is locked; `generate.parity.test.ts` is the
  canonical output.
- **Paths that only break in a browser → Playwright** (`e2e/*.spec.ts`):
  AudioWorklet, blob downloads, file input, a second page load, real pointer
  layout. A test that could run in Vitest belongs in Vitest.
- `pnpm test:e2e` runs Chromium against the **built** app (`pnpm build && pnpm
  preview`, base `/formula-lab/`) — the dev server's base `/` would hide
  worklet-URL bugs that only appear on Pages.
- WebKit/Firefox are defined as projects but run locally on demand
  (`pnpm exec playwright test --project=webkit`), before a release. CI runs
  Chromium only.
- The browser is never asked to match Node's bytes — only for sanity (no
  exception / no NaN / not all zero). **A browser-side mismatch is never a reason
  to touch `generate.ts`.** [`browser-dsp-checked-for-sanity`](codifier/index.html#browser-dsp-checked-for-sanity).
- Locators go through `data-testid` (play / export-wav / export-png /
  import-preset) so wording and UI redesign do not invalidate them.

## Versioning

- **Standard**: Semantic Versioning 2.0.0. See [`semver.md`](./semver.md)
  (source: https://semver.org/).
- **Notation**: tags are `v` + semver (`v0.7.0`). Branches never carry a version
  name.
- **Source of the version**: only `frontend/package.json` `version` (the same
  value without the `v`). When a commit that bumps it reaches `main`,
  `release.yml` verifies it and creates the tag and the Release. Neither is made
  by hand.
- **Public API** (the declaration spec item 1 requires): what users keep and
  exchange.
  1. Saved data — preset JSON / share link / localStorage / snippet export.
     The canonical shapes live in `frontend/src/lib/types/`.
  2. The formula language — accepted syntax, variables and functions.
  3. Exports — the Serum `.wav` (clm chunk) / `.png` formats.

| Change | From 1.0.0 | While 0.y.z |
| --- | --- | --- |
| Breaks backward compatibility of the public API | MAJOR | MINOR |
| Backward-compatible feature / deprecation | MINOR | MINOR |
| Backward-compatible bug fix | PATCH | PATCH |
| Touches no public API (tests, CI, docs) | no release | no release |

- **While 0.y.z**, spec item 4 applies. A breaking change bumps MINOR and is
  marked "breaking" in the milestone (`docs/milestones/`) and the release notes. The condition for
  1.0.0 is decided separately.
- **Scope**: from the version after v0.6.0. Tags and Releases v0.1.0–v0.6.0 are
  not rewritten (spec item 3); their numbers stay as they were assigned.
- **Format numbers are separate**: `Preset.formatVersion`, the snippet export
  `version`, and the `.v1` / `.v2` localStorage keys move independently of the
  app version.

## CI
On push: `pnpm install → typecheck → biome ci → test`, plus a separate e2e job
(`playwright install --with-deps chromium`, cached, then `pnpm test:e2e`).

A push to `main` that includes `frontend/package.json` runs `release.yml`. For an
unreleased version it verifies with `check → lint → test → build`, then creates
the `vX.Y.Z` tag and the Release (nothing happens if it already exists). On
success `pages.yml` deploys the latest Release to GitHub Pages.
