# Tech stack (phase5-stack)

Evidence: `.h2p/source/refactored/` (Phase 4 tidied HTML), Phase 2 (intent/scope:
public web app, backend none, long-term growth), Phase 3 (3-layer structure),
foundations.md. Two-stage: Stage 1 necessity (agent, evidence-based) / Stage 2
candidate (user choice). Base stance: conservative; unnecessary dependency = defect.

## Per-category decisions

### Language / type system
- necessity: foundations B top priority; JS→TS is the largest retrofit; public +
  long-term. The pure DSP logic (parser/compiler/fft/generate) benefits most from types.
- verdict: adopted
- technology: TypeScript (latest stable, `strict: true`)
- role in the project: types across all 3 layers; the canonical Preset/Stage/Snippet
  shapes (Diagram 2) become TS types.
- candidates not chosen & why: plain JS + JSDoc — insufficient rigor for long-term.

### Build tool / dev server
- necessity: long-term public SPA + TS needs dev server, bundling, HMR.
- verdict: adopted
- technology: Vite (latest); **plain Svelte + Vite** via the `svelte-ts` template
  (NOT SvelteKit — no SSR/routing needed; user choice).
- role in the project: dev server, TS transpile, bundle, static build for hosting.
- candidates not chosen & why: Webpack/Parcel — heavier/slower for this profile;
  SvelteKit — its SSR/router machinery is over-provisioning for a single-page tool
  (SSR rejected below).

### UI approach / framework
- necessity: the refactored HTML's global-vars + manual-DOM does not scale to
  long-term growth (Phase 2); repeated structures (StageRow, SnippetRow) and
  reactive derived state (Wavetable recompute) are componentization evidence.
- verdict: adopted (Stage 2 user choice)
- technology: **Svelte 5** (runes). Version policy: Svelte 5 latest.
- role in the project: the **UI shell layer only** (chain rows, editor chrome,
  controls, modal, badges). The DSP/Canvas/Audio core stays framework-agnostic TS
  modules in the logic layer; Canvas is driven imperatively via bound element refs.
- candidates not chosen & why: React (largest ecosystem but largest bundle; user
  preferred Svelte) / Vue (viable; user preferred Svelte) / plain TS+Vite (viable but
  the user wants a component model + shadcn for planned visual work).

### UI component set / theming
- necessity: user explicitly anticipates follow-up visual/theming work (color
  theme, buttons, components). foundations A (design tokens) + F (a11y/UI integrity).
  Note: this **updates** the initial Stage-1 lean against component libraries — that
  was aimed at *heavy runtime* libraries (MUI). shadcn-svelte is copy-in (owned code)
  + headless + Tailwind, a different, lighter class, and matches the stated future intent.
- verdict: adopted (Stage 2 user request)
- technology: **shadcn-svelte** (built on **bits-ui** headless primitives), latest.
- role in the project: standard chrome (button/dialog/select/dropdown) + the
  **color-theme token layer (CSS variables)**. Bespoke UI (Canvas panels, formula
  Editor, chain rows) stays custom; shadcn is not forced onto them.
- **First-Principle constraint**: Phase 7 themes shadcn to **reproduce the current
  bespoke look** (theme tokens derived from the current CSS custom properties); the
  P7 gate still requires appearance parity. Future visual changes ride on this theme.
- candidates not chosen & why: MUI/heavy runtime libs — heavy, opinionated, useless
  for Canvas/Audio; Radix (React-only) — wrong framework.

### Styling strategy (see also its own section below)
- necessity: refactored HTML has partly-tokenized CSS custom props + bespoke design;
  Tailwind is required by shadcn-svelte anyway.
- verdict: adopted
- technology: **Tailwind CSS v4** (Vite plugin) + CSS-variable theme tokens.
- role: utility-first styling for the UI shell; theme tokens (from the current
  `:root` custom properties) as the color/spacing source of truth.

### State management
- necessity: Diagram 3 shared state is small (in-memory Preset = base+chain+name;
  derived Wavetable; snippet dictionary). Heavy work is imperative Canvas drawing —
  not a re-render bottleneck a state library would fix.
- verdict: rejected (dedicated library)
- technology: none — **Svelte 5 built-ins** (`$state` / `$derived` runes; small
  module-level stores where cross-component sharing is needed).
- role in the project: n/a (built-ins).
- candidates not chosen & why: Zustand/Jotai/Recoil — fine-grained-subscription and
  state-out-of-UI benefits barely apply at this scale; extra dependency + scattered
  state = over-design. (This is a React-ecosystem set anyway; Svelte runes cover it.)

### Router
- necessity: single page; Diagram 4 has no routes; no multi-page input. URL hash is
  used only to carry a shared Preset (one `hashchange`/read, not routing).
- verdict: rejected
- technology: none.
- candidates not chosen & why: the whole category is unnecessary — no navigation exists.

### Networking / data fetching
- necessity: backend none; zero fetch/XHR; persistence via localStorage, files,
  clipboard only.
- verdict: rejected
- technology: none.
- candidates not chosen & why: axios/TanStack Query — no network surface to justify them.

### Validation schema
- necessity: the only trust boundary is imported Preset/Snippet JSON + shared-URL
  hash (public app). Hand-written validators (`parsePreset`, `normalizeImportedSnippet`,
  `fromStoredChain`) already cover it and were kept canonical-only in Phase 4.
- verdict: rejected (for now)
- technology: none — hand-written validators at the data-access boundary.
- candidates not chosen & why: Zod — a single dependency for a small, working import
  surface; adopt only if the import surface grows (recorded in backlog). No `shared/`
  (backend none), so no cross-side schema canon is needed.

### Render strategy
- necessity: Canvas + Web Audio + localStorage = pure client tool; no SEO-critical
  server content.
- verdict: CSR / SPA, static hosting. Meta-frameworks (Next/Nuxt/SvelteKit-SSR) rejected.
- technology: static build (Vite) → any static host.
- candidates not chosen & why: SSR/SSG add nothing for an interactive local tool.

### Testing
- necessity: long-term growth (foundations E/G); the pure logic (parser, compiler,
  fft, generate, formatFormula, the Preset seam) is highly unit-testable.
- verdict: adopted
- technology: **Vitest** (+ `@testing-library/svelte` + `jsdom` for component tests
  when needed).
- role in the project: unit tests for logic-layer pure functions first; component
  tests for UI shell as it grows.
- candidates not chosen & why: Jest — extra config vs Vite; Vitest shares Vite's
  transform pipeline.

### Lint / format
- necessity: foundations G "build discipline from day one"; long-term.
- verdict: adopted
- technology: **Biome** (lint + format, one tool).
- role in the project: format + lint in dev and CI-ready.
- candidates not chosen & why: ESLint + Prettier — two tools, heavier config; Biome
  covers TS well.

## Styling strategy
- chosen approach: **Tailwind CSS v4 + shadcn-svelte theme tokens (CSS variables)**.
- rationale: user choice; required by shadcn-svelte; the current bespoke design maps
  to a theme-token layer seeded from the existing `:root` custom properties, so the
  visual identity is preserved (P7 reproduces it) while future theming rides on the
  token system.

## Backend (only when backend: mock)
N/A — backend: none. No `shared/`, no contract method. Phase 8 skipped.

## Foundation
- package manager: **pnpm** (user choice).
- version control & testing approach: git (already initialized). Long-term horizon →
  Vitest test infrastructure + Biome discipline from day one; Phase 6 designs the
  concrete workflow (scripts, hooks, CI-readiness).

## Scaffold commands
Command sequence Phase 7 executes (project root = repo root; frontend under `frontend/`).
Steps marked (config) are file edits the Phase 7 agent performs, not shell commands.

- `pnpm create vite@latest frontend --template svelte-ts`
- `cd frontend && pnpm install`
- `pnpm add -D tailwindcss @tailwindcss/vite`
- (config) add `tailwindcss()` to `vite.config.ts` plugins; add `@import "tailwindcss";` to the app stylesheet
- (config) add a `$lib` path alias in `vite.config.ts` + `tsconfig.json` (shadcn-svelte compat)
- `pnpm dlx shadcn-svelte@latest init`   (Svelte 5 + Tailwind v4; choose the theme, then add components as needed, e.g. `pnpm dlx shadcn-svelte@latest add button dialog select`)
- `pnpm add -D @biomejs/biome && pnpm exec biome init`
- `pnpm add -D vitest @testing-library/svelte jsdom`
- (config) add `test` (vitest), `lint`/`format` (biome) scripts to `package.json`
