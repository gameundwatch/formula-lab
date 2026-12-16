# ubiquitous.md — canonical language of the project

Terms and names are canonical in **English**. Diagram element names, code
identifiers, and document terms all follow them.

The term ledger is [`.claude/lexicon/terms.csv`](../.claude/lexicon/terms.csv),
read and written through the `lexicon` skill. This file holds no terms, only how
this project uses the ledger.

## Columns

The columns are defined by the `lexicon` skill. This project adds:

- `term` is the English code identifier. The Japanese term goes to `aliases`.
- `definition` is in English, whatever language the conversation is in. The full
  shape of an identifier follows the meaning, after `Identifier:`.

## Operating rules
- **Append-only.** When new code needs a new concept, register it in the ledger
  before use.
- **Renaming an existing term is a design change.** No silent paraphrasing.
- **Retiring a term is also a design change.** Keep the row and rewrite its
  `definition` as `Retired in vX.Y.Z. Was: … Why: …`, so that older presets,
  documents and commits remain readable. Never reuse a retired identifier for a
  different concept.

## Naming cautions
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
