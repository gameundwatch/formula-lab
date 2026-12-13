# Tech stack

Chosen conservatively, evidence-based. **Recording what was left out matters** —
it stops future developers from re-adding unnecessary dependencies. 日本語版:
`ja-JP/tech-stack.md`.

## Adopted

| Category | Choice | Role / rationale |
|---|---|---|
| Language | **TypeScript** (strict) | types/contracts across layers; JS→TS is the biggest retrofit |
| Build | **Vite** (plain Svelte+Vite, `svelte-ts`; not SvelteKit) | dev/bundle/static build; no SSR/router needed |
| UI | **Svelte 5** (runes) | UI shell layer only; fits repeated UI + derived state |
| Components/theming | **shadcn-svelte** (bits-ui) | standard chrome + color-theme token layer (init not yet run) |
| Styling | **Tailwind v4** + CSS-variable theme | utilities + tokens |
| State | **Svelte built-ins** (`$state`/`$derived`) | no dedicated library |
| Testing | **Vitest** | logic-layer unit tests; DSP locked by origin-output parity |
| E2E | **Playwright** (Chromium in CI) | only what breaks in a browser: worklet, downloads, import, reload ([`test-runner-split`](codifier/index.html#test-runner-split)) |
| Lint/format | **Biome** | discipline from day one (.ts; svelte-check for .svelte) |
| Package manager | **pnpm** | — |
| Rendering | **CSR/SPA, static hosting** | pure client tool |

## Rejected (i.e. do not add later)

- **Router** — single page, no routes; the URL hash only carries a shared preset.
- **Dedicated state library (Zustand/Jotai/…)** — shared state is small; Svelte
  runes suffice.
- **Heavy UI libraries (MUI/…)** — useless for Canvas/Audio/Editor.
- **Networking library (axios/TanStack Query)** — no backend, zero fetch.
- **SSR/meta-frameworks (Next/Nuxt/SvelteKit-SSR)** — pure client tool.
- **DSP library / wasm** — the custom implementation is locked by parity tests;
  do not replace.
- **Zod** — the import trust boundary is small; hand-written validators suffice
  (revisit if it grows).

## About shadcn-svelte

It is in the stack but **init has not been run** (the migration reproduced the
UI with the bespoke CSS). Introduce it when doing the follow-up visual/theming
work (color theme, buttons, components). Phase 7 was obligated to reproduce the
current look, so the existing CSS was kept.

## Scaffold commands (setup reference)

```
pnpm create vite@latest frontend --template svelte-ts
cd frontend && pnpm install
pnpm add -D tailwindcss @tailwindcss/vite
# add tailwindcss() plugin + $lib alias to vite.config.ts; @import "tailwindcss" in app.css
pnpm dlx shadcn-svelte@latest init      # when doing the visual/theming task
pnpm add -D @biomejs/biome && pnpm exec biome init
pnpm add -D vitest @testing-library/svelte jsdom
pnpm add -D @playwright/test && pnpm exec playwright install chromium
```
