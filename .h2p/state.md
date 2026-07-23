# html-to-project state

## meta
- created: 2026-07-22T04:43:01Z
- last_updated: 2026-07-23T04:00:00Z
- current_phase: 9
- language: ja
- input_type: A
- backend: none   # settled P2: fully client-side, no server traces. Phase 8 skipped.

## source
Input evacuation / working-copy status and analysis-target confirmation.
- **Type A**: evacuated input under .h2p/source/.
  - copied_files:
    - source/formula_lab.html
- analysis_target: source/formula_lab.html   # single-page app, confirmed by user (moved to origin/)
- notes: Single HTML file "Formula Lab — Wavetable Editor for Serum 2", 2700 lines. Vanilla JS + Canvas. CDN: Font Awesome, Google Fonts only. No package.json, no JS framework. lang="ja".

## phases
| # | name | status | artifact |
|---|------|--------|----------|
| 1 | Analysis (A: observe / B: inventory & diagnose) | done | .h2p/phase1-analysis.md (incl. behavior checklist) |
| 2 | Requirements & contract elevation | done | .h2p/phase2-requirements.md, .h2p/ubiquitous.md |
| 3 | Structure (A: give / B: redesign & migration plan) | done | .h2p/phase3-structure.md |
| 4 | Structural refactoring | done | .h2p/phase4-refactor.md, source/refactored/ (A) |
| 5 | Tech stack selection | done | .h2p/phase5-stack.md |
| 6 | Development workflow design | done | .h2p/phase6-workflow.md |
| 7 | Frontend implementation / migration | done | frontend/ |
| 8 | Backend implementation | skipped | backend/, shared/ (n/a — backend: none) |
| 9 | Documentation | done | CLAUDE.md, README.md, documents/ |

## gates
- p4_html_behaves: passed (commit 6da722d)
- p7_frontend_behaves: passed (commit 5a86056)
- p8_integration_runs: n/a   # backend: none

## approved_deviations
- 2026-07-22 P4: Snippet legacy category alias removed (user-directed). Dropped 'filter'→'additive' migration in loadUserSnippets and normalizeImportedSnippet. Snippet dictionaries/imports using the old 'filter' category now fall back to 'spectrum' instead of remapping to 'additive'.
- 2026-07-23 P7: Safari playback is silent (WebKit ScriptProcessorNode unreliable). User accepted deferring it (Chrome/Chromium works). Likely shared with origin (same API) → not a migration regression. Fix = AudioWorklet, tracked in issues.md ISSUE-002 (post-handoff).
- 2026-07-22 P4: Legacy preset formats no longer load (user-directed). Removed the legacy chain-field normalization ('phase'/'in'/mute) and the v1 localStorage store migration ({amp,phase}). Reason: the user judged that carrying legacy compat defeats the purpose of Phase 4 canonicalization. Only the canonical Preset shape (formatVersion/phaser/isMuted) is accepted.

## decisions
- 2026-07-22T04:43:01Z P0: input_type=A (single HTML, no package.json, vanilla JS+Canvas). Dialogue/artifact language=ja per user choice.
- 2026-07-22T04:43:01Z P0: formula_lab.html moved into origin/ (frozen baseline) with user agreement; working copy at .h2p/source/.
- 2026-07-22T04:45:00Z P1: analysis_target fixed to source/formula_lab.html (single-page app, only HTML file). Observed: fully client-side, NO backend/fetch traces. Persistence via localStorage (2 keys: userSnippets.v1, formulas.v2). Sharing via URL-hash + clipboard. Vanilla JS (no framework CDN); Web Audio (ScriptProcessorNode, deprecated), Canvas 2D. Deps CDN = Google Fonts + Font Awesome only.
- 2026-07-23T04:00:00Z P9 DONE + MIGRATION COMPLETE. Generated CLAUDE.md (governing), README.md, documents/ (architecture w/ Mermaid, requirements, tech-stack, workflow, ubiquitous, behavior-checklist). Startup verified (pnpm dev = HTTP 200, build ok). All 9 phases complete (P8 skipped: backend none). Working dir .h2p/ archived to .h2p-archive/ (kept in git). User will handle final disposal of .h2p-archive/ themselves.
- 2026-07-23T03:30:00Z P7 GATE PASSED (user "GATE OK"). Full frontend reproduced in Svelte 5 (3 layers, logic parity-locked). Feature audit gaps (6) all restored. Machine checks green (build/typecheck/biome/33 tests incl DSP parity/dev-server 200). User confirmed visual/interaction in Chrome. One accepted deviation: Safari playback silent (ISSUE-002, deferred). → Phase 8 SKIPPED (backend none) → Phase 9.
- 2026-07-23T02:30:00Z P7 UI COMPLETE (awaiting gate = user visual confirm): Full UI shell built in Svelte 5. Components: App, SignalCard (Base summary + chain + drag-drop reorder + charcount + modebadge), Editor (highlight overlay + Tab/Shift+Alt+F format + Alt+drag number-scrub + autocomplete popup w/ caret positioning), Wave/Spectrum/Table(3D orbit)/Phase views + Legend (chord toggles), Controls (pos/frames/note/scan/play/zoom), Export (.wav/.png), PresetBar (save/load/share/reseed/refresh), SnippetModal (add/edit/delete/import/export). render/draw.ts (canvas), render/number-scrub.ts + render/caret.ts (actions). state.svelte.ts (runes store; derived Wavetable). CSS: original ported verbatim (parity). shadcn-svelte init DEFERRED to follow-up theming task (reproduction uses bespoke CSS; user framed shadcn for later visual work). All 40 checklist items functionally implemented. Machine checks green: build, typecheck 0, biome 0, 33 vitest (incl 3 DSP parity), dev-server boots. NEXT: generate .h2p/review/p7-compare.html + user runs `pnpm dev` and confirms visuals/interaction against the 40-item checklist → then commit `h2p: P7 gate passed`.
- 2026-07-23T01:30:00Z P7 PROGRESS (frontend/ under construction; gate NOT yet passed): Scaffold done (Vite+Svelte5+TS, Tailwind v4, Biome, Vitest, pnpm, $lib alias). LOGIC layer ported+tested (framework-agnostic TS in src/lib/logic): formula language/parser/compiler, dsp fft/rand/generate(pure, seed+frameCount params, canonical 'phaser')/chroma, completion, serum-export(wav/png byte builders). DATA-ACCESS layer done (src/lib/data): preset serializer+working-store (canonical Stage = serialized shape, P4 DTO collapsed to validation), share-link (base64url hash+clipboard), file-io, snippet-store, player (WavetablePlayer ScriptProcessor isolated for ISSUE-001). 27 vitest tests green incl. 3 DSP PARITY cases locked to exact origin output. build/typecheck/biome all green. REMAINING: logic/format+highlight (editor support), UI SHELL (all Svelte components reproducing look + shadcn theme), then P7 gate (40-item checklist + user visual confirm). Commits: 385ce3f(logic) 65999e8(data) f79434b(export/player).
- 2026-07-22T06:20:00Z P7 (consult): User reported audio dropout on rapid value-scrub during Play. Diagnosed root cause = main-thread contention (ScriptProcessorNode audio callback + synchronous generate() on same thread), NOT FFT speed → dsp.js rejected (wrong layer, parity risk, unmaintained). Real fix = AudioWorklet + generate()→Worker + scrub throttle. User chose A (faithful reproduction now; fix post-handoff). Created project-facing `issues.md` ledger (root) as the standing place to stack deferred technical issues; ISSUE-001 flagship + others migrated from state backlog. Migration still provisions the seams (pure generate()=Worker-ready, WavetablePlayer isolated=AudioWorklet-swappable).
- 2026-07-22T06:10:00Z P6: Workflow settled. Solo + long-term → trunk-based (main always releasable, short topic branches, self-review, no mandatory PR) + CI-ready (push: typecheck/biome/vitest; workflow file left as template, deploy post-handoff). Philosophy: DSP fidelity #1, layer separation (logic=framework-agnostic TS+tests, Svelte=shell, data-access owns serialization), appearance/behavior parity, tokens over hardcode. P7 order: scaffold → logic layer+tests (parity vs origin where feasible) → data-access → UI shell (shadcn themed to reproduce current look) → wire+P7 gate (40-item checklist + user visual confirm).
- 2026-07-22T05:55:00Z P5: Stack settled. ADOPTED: TypeScript(strict), Vite (plain Svelte+Vite, svelte-ts — NOT SvelteKit), Svelte 5 (runes), shadcn-svelte (+bits-ui) for chrome/theming, Tailwind v4, Vitest, Biome, pnpm. CSR/SPA static. State = Svelte built-ins (no dedicated lib). REJECTED (recorded): Router (single page), dedicated state lib (small shared state), heavy UI libs/MUI, networking libs (backend none), SSR/meta-frameworks, Zod (hand-written validators suffice; deferred to backlog). shadcn note: initial Stage-1 lean against component libs updated — shadcn-svelte is copy-in/headless (owned), matches user's planned visual work (foundations A/F); P7 MUST theme it to reproduce current bespoke look (appearance parity gate). DSP/Canvas/Audio core = framework-agnostic TS in logic layer. Ubiquitous Part 2 idioms added (Svelte/Tailwind/theme-tokens).
- 2026-07-22T05:30:00Z P4: Type A focused refactor done + gate. C1 Preset contract seam (canonical formatVersion/phaser/isMuted at data-access boundary; internal domain untouched). C2 CSS tokens (--inset, --accent-grad; pixel-identical) + JS AUDIO_BLOCK_SIZE. Per user: LEGACY FORMAT SUPPORT REMOVED (fromStoredStage canonical-only; v1 store migration + boot cleanup + FORMULA_STORE_KEY_V1 deleted) → recorded in approved_deviations. User confirmed visual/behavior OK. Machine checks: syntax OK, seam round-trip + canonical-only + legacy-rejected tests pass. Layer/state/a11y/i18n + internal 'phase'→'phaser' rename deferred to P7. Snippet category 'filter'→'additive' legacy alias left as-is (flagged).
- 2026-07-22T05:10:00Z P3 (user review): confirmed WavetablePlayer in data-access layer (external-resource I/O); Seed stays OUT of Preset (status quo — shared links may render different RNG waveforms, accepted). All 4 diagrams agreed. → P4.
- 2026-07-22T05:05:00Z P3: 4 Mermaid diagrams drafted in phase3-structure.md (+ disposable view .h2p/review/p3-diagrams.html). Layer assignment: UI → Logic(pure: Parser/Compiler/WavetableGenerator/fft/Formatter/CompletionProvider/SerumExporter/PresetBuilder) → Data-access seam (PresetStore/PresetSerializer/SnippetStore/FileIO/ShareLink/WavetablePlayer). Key rule: UI never touches serialization formats; only data-access knows JSON/base64url/localStorage (future-backend swap point). Type/State separation: Preset/Stage/Snippet+enums are the persisted/exchanged contracts (D2); Wavetable/Frame are derived runtime state, kept OUT of D2 and placed in D3 (coupling-prevention). Awaiting user agreement on all 4 diagrams.
- 2026-07-22T04:58:00Z P2 (user review): Why refined = "extend Serum's Formula text input and raise its usability" (not merely bypass the char limit). Serialization = pure functions over the single canonical Preset type. Rename PhaseStage → PhaserStage, discriminant 'phase' → 'phaser' (legacy 'phase' normalized on load). ubiquitous.md canonical notation = English (JP term column kept); doc JP-localization deferred to Phase 9.
- 2026-07-22T04:50:00Z P2: distribution=public web app; backend=none (client-side complete, no server traces — user chose fidelity to current features); horizon=long-term growth. Phase 8 SKIPPED, no shared/. Contract elevation: unify the 3 divergent Preset representations (file JSON / URL-hash base64url / localStorage v1|v2) into ONE canonical Preset {formatVersion,name,base,chain}, serialization split out. Persistence/share/export kept behind a data-access seam (future backend = swap point). Foundations prioritized: TS, typed contracts, i18n readiness (currently JP-hardcoded), a11y, layer separation, testability, perf seams (parser/render/audio split). Ubiquitous ledger established; note: PhaseStage (op) vs phase (quantity) must stay distinct; base editor `AMP` → canonical Base/baseFormula.

## backlog
Technical issues / deferred improvements now live in the project-facing ledger
**`issues.md`** (repo root) — do not duplicate them here. Summary of what moved there:
ISSUE-001 audio dropout on rapid scrub during Play (root cause = main-thread
contention: ScriptProcessorNode + synchronous generate() on same thread; fix =
AudioWorklet + generate()→Worker + throttle; NOT a DSP-library problem — dsp.js
rejected), ISSUE-002 ScriptProcessor→AudioWorklet, ISSUE-003 CSP/`new Function`
unsafe-eval, ISSUE-004 i18n, ISSUE-005 CDN self-host, ISSUE-006 Zod-if-grows,
ISSUE-007 responsive. Roadmap features (cloud save/accounts/sharing server) also noted there.
- (h2p-process) User's DSP-tech-in-stack question: ANSWERED (2026-07-22). DSP = custom implementation ported to framework-agnostic TS + types + Vitest parity tests; no DSP lib / no wasm; AudioWorklet/Worker/CSP-hardening = seams provisioned, deferred to issues.md.
