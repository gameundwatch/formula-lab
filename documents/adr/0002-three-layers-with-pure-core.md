---
status: accepted
---

# Three layers (state → services → data) plus a dependency-free pure core

Orchestration had accumulated in two places that should not hold it: event
handlers in `App.svelte` (preset save/load/share, wavetable export) and the
Svelte store (`state.svelte.ts`, which read the URL hash, localStorage and the
snippet dictionary directly). We introduce a **services layer** that owns every
composition and is the **only** importer of `data/`. `logic/` is explicitly
*not* placed in that stack: it has zero dependencies and is callable from
anywhere.

```
state    (App.svelte / components/ / render/ / state.svelte.ts)
   ↓        ↑ return values only
services (side-effecting composition; the sole entry point to data/)
   ↓
data     (localStorage / File / clipboard / Web Audio / serialization)

logic/ types/ = dependency-free pure core, referenced by any layer
```

## Why logic/ is outside the stack rather than a fourth rung

Measured on the codebase before the change: **11** direct imports from the top
layer into `logic/` (`format` from Editor/SummaryInput, `chroma` from
draw/Legend, `completion` from autocomplete, `generate` from the store), **9**
direct imports into `data/`, and **0** imports from `logic/` into `data/`.

A strict `state → services → logic → data` chain is therefore false in practice
and undesirable in principle — wrapping `formatFormula` in a service to satisfy
a diagram would be pure ceremony. Layers describe the direction of *side
effects*; `logic/` has none, so it does not belong on a rung.

## The rules this produces

- **`services/` never imports `app`.** It takes arguments and returns values,
  which keeps it framework-agnostic and trivially testable. The top layer wires
  state to services.
- **The top layer must not import `data/` directly.** Exactly two exceptions
  exist and are deliberate:
  1. the `WavetablePlayer` instance, constructed in `App.svelte` because it
     needs getters into `app` — which services may not hold;
  2. the store's persistence methods (`persist()`, `persistSnippets()`), which
     may call `data/` directly, but only to write state the store owns.
- **`logic/` means the *domain-computation* pure core** — parser, compiler, DSP,
  formatter, completion. It does **not** mean "everything pure".

## The non-obvious part: pure serializers stay in data/

`presetToJson`, `parsePreset`, `parseChain`, `toPayload`, `b64urlEncode/Decode`,
`encodePresetToHash`, `importSnippets`, `exportSnippetsJson` and friends —
roughly ten functions — perform no I/O whatsoever. By a purity rule they would
belong in `logic/`. They stay in `data/` anyway.

The reason is the seam. CLAUDE.md §2 exists so that moving to cloud storage
touches one place: when persistence changes, the *format* changes with it. A
future `preset.ts` backed by an API replaces both the wire format and the I/O in
a single edit. Splitting the format away from the I/O to satisfy a purity rule
would cut that seam in half and buy nothing — `logic/`'s definition is narrowed
instead.

## Rejected alternatives

- **`src/lib/helper/`** (the original roadmap wording) — a name that defines no
  boundary. Every function that is awkward to place ends up there.
- **Absorbing the handlers into the existing `data/` modules** — smaller diff,
  but those functions read and write `app`, which would create a `data/ →
  state.svelte.ts` back-edge and break the one-way dependency rule outright.
- **Making the orchestration methods on the store** — removes the duplication
  question, but grows an already-large `state.svelte.ts` and keeps the policy
  logic untestable.
