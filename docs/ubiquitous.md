# ubiquitous.md — canonical language of the project

Terms and names are canonical in **English**. Diagram element names, code
identifiers, and document terms all follow them.

The term ledger is [`.claude/lexicon/terms.csv`](../.claude/lexicon/terms.csv),
read and written through the `lexicon` skill. This file holds no terms, only how
this project uses the ledger. Naming rules are articles in
[`docs/codifier/`](codifier/index.html).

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
