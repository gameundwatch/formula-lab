# ubiquitous.md — canonical language of the project

Terms and names are canonical in **English**. Diagram element names, code
identifiers, and document terms all follow them.

- **Part 1, the term ledger, is [`.claude/lexicon/terms.csv`](../.claude/lexicon/terms.csv)**,
  read and written through the `lexicon` skill. This file holds no terms.
- **Part 2, the naming grammar**, is below.

---

## Part 1: Term Ledger (how this project uses the lexicon)

The columns are defined by the `lexicon` skill. This project adds:

- `term` is the English code identifier. The Japanese term goes to `aliases`.
- `definition` is in English, whatever language the conversation is in. The full
  shape of an identifier follows the meaning, after `Identifier:`.

### Operating rules
- **Append-only.** When new code needs a new concept, register it in the ledger
  before use.
- **Renaming an existing term is a design change.** No silent paraphrasing.
- **Retiring a term is also a design change.** Keep the row and rewrite its
  `definition` as `Retired in vX.Y.Z. Was: … Why: …`, so that older presets,
  documents and commits remain readable. Never reuse a retired identifier for a
  different concept.

### Naming cautions
- **A space name alone is the quantity; suffixed with `Stage` it is the段.**
  `spectrum` / `phase` are the harmonic amplitude and angle (rows of the ledger);
  `SpectrumStage` / `PhaseStage` are the chain units that rewrite them. The
  three views (`WaveView` / `SpectrumView` / `PhaseView`) show the quantities,
  and each stage kind rewrites exactly the one its name shares — that pairing
  is the point of the naming, so never drop the `Stage` suffix to "shorten" it.
- **`p` and `q` are the same quantity under two names** — the harmonic index;
  the compiler puts them in one eval slot. They differ only in which space
  claims them, which is precisely what makes the space derivable from the text.
- The current base-editor identifier `AMP` is opaque. The canon is
  **Base / baseFormula** (Type A is 0→1, so replacing the identifier is fine).
- Booleans start with `is/has/can/should` (e.g. `isMuted`) — per Part 2.

---

## Part 2: Naming Grammar (fixed — do not edit)

The ledger provides the vocabulary; this grammar provides the construction.
**Dictionary-style naming** — names whose meaning is clear on sight — makes
explanatory comments unnecessary. Follow this fixed
dictionary. The grammar applies **only to new and modified
code**; never mass-rename existing code.

### Verb dictionary (function names start with a verb used in this sense)
| Verb | Meaning |
|------|---------|
| get | synchronous, side-effect-free retrieval (returns what is at hand) |
| fetch | retrieval over the network |
| load | read from storage / file |
| save | write to persistence |
| create | bring a new entity into existence (an ID is born) |
| build | assemble from parts (pure, no side effects) |
| parse | string/external format → internal structure |
| format | internal structure → display string |
| to<X> | type/format conversion (pure; e.g. toDate, toJson) |
| validate | check and report violations |
| render | reflect onto the screen |
| handle | respond to an event (e.g. handleSubmit) |
| update | modify an existing entity |
| remove | take out of a collection (the entity remains) |
| delete | destroy the entity itself |
| find | look for one match (may not exist) |
| filter | return all matches |
| init | prepare for use / initialize |

### Modifier rules
- **Booleans** start with `is` / `has` / `can` / `should`
  (`isOpen`, `hasError`).
- **Numbers carry their unit in the name** (`timeoutMs`, `widthPx`,
  `delaySeconds`, `maxRetryCount`). Unit-less numeric names are forbidden.
- **Collections** are plural (`users`); keyed lookups are `xxxById`
  (`usersById`).
- **Never break symmetric pairs**: open/close, add/remove, start/stop,
  show/hide, begin/end. Do not swap one side for a different word.
- **Name length scales with scope**: `i` inside a loop is fine; abbreviations
  in module-level / exported names are not (except conventional ones like
  URL, ID).

### Project-specific idioms
Conventions that stem from the chosen tech stack.
- **Components**: `PascalCase.svelte` (one component per file). Non-component
  logic/util modules: `kebab-case.ts`.
- **State (Svelte 5 runes)**: `$state` for local mutable state, `$derived` for
  derived values (e.g. the Wavetable), `$effect` for side effects. No dedicated
  state library.
- **Event handlers**: `handleXxx` (e.g. `handleAddStage`); wired as Svelte 5
  attribute handlers (`onclick={handleAddStage}`).
- **shadcn-svelte** components live under `$lib/components/ui/`; app components
  under `$lib/components/`. Pure logic (parser/compiler/generator/exporter/seam)
  under `$lib/` as framework-agnostic TS (no Svelte imports in the logic layer).
- **Services** live in `$lib/services/` as framework-agnostic TS. They never
  import `app` — arguments in, values out. They are the only modules allowed to
  import `$lib/data/` ([`ui-reaches-data-through-services`](codifier/index.html#ui-reaches-data-through-services)).
- **`data/` may use runes** where a seam has to be observable by the UI; such a
  file is named `*.svelte.ts` (e.g. `data/player.svelte.ts`, whose `isPlaying`
  is `$state`). The prohibition on Svelte imports applies to `logic/`, not
  `data/`.
- **Theme tokens**: color/spacing live as CSS variables in the shadcn theme layer
  (seeded from the original `:root` custom properties); Tailwind utilities reference
  them. Do not hardcode hex in components.
- **Boolean props/state**: `is/has/can/should` (per the modifier rules above).
