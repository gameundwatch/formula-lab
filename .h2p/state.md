# html-to-project state

## meta
- created: 2026-07-22T04:43:01Z
- last_updated: 2026-07-22T04:45:00Z
- current_phase: 1
- language: ja
- input_type: A
- backend: undecided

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
| 1 | Analysis (A: observe / B: inventory & diagnose) | in_progress | .h2p/phase1-analysis.md (incl. behavior checklist) |
| 2 | Requirements & contract elevation | pending | .h2p/phase2-requirements.md, .h2p/ubiquitous.md |
| 3 | Structure (A: give / B: redesign & migration plan) | pending | .h2p/phase3-structure.md |
| 4 | Structural refactoring | pending | .h2p/phase4-refactor.md, source/refactored/ (A) |
| 5 | Tech stack selection | pending | .h2p/phase5-stack.md |
| 6 | Development workflow design | pending | .h2p/phase6-workflow.md |
| 7 | Frontend implementation / migration | pending | frontend/ |
| 8 | Backend implementation | pending | backend/, shared/ |
| 9 | Documentation | pending | CLAUDE.md, README.md, documents/ |

## gates
- p4_html_behaves: not_checked
- p7_frontend_behaves: not_checked
- p8_integration_runs: not_checked

## approved_deviations
- <empty if none>

## decisions
- 2026-07-22T04:43:01Z P0: input_type=A (single HTML, no package.json, vanilla JS+Canvas). Dialogue/artifact language=ja per user choice.
- 2026-07-22T04:43:01Z P0: formula_lab.html moved into origin/ (frozen baseline) with user agreement; working copy at .h2p/source/.
- 2026-07-22T04:45:00Z P1: analysis_target fixed to source/formula_lab.html (single-page app, only HTML file). Observed: fully client-side, NO backend/fetch traces. Persistence via localStorage (2 keys: userSnippets.v1, formulas.v2). Sharing via URL-hash + clipboard. Vanilla JS (no framework CDN); Web Audio (ScriptProcessorNode, deprecated), Canvas 2D. Deps CDN = Google Fonts + Font Awesome only.

## backlog
- <empty if none>
