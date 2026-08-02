---
status: accepted
---

# A snippet's variable space is derivable, and is deliberately not used to classify it

v0.6.0 removes `SnippetCategory` — the fixed enum `basic / spectrum / modulator /
additive / q-map / phase` — and replaces it with free tags (`tags?: string[]`).
Nothing takes the enum's structural place. The dictionary is a flat list filtered
by tag chips, with no grouping and no space badge on a row.

That last part is the decision worth recording, because the code makes the
opposite look like an oversight.

## The space is fully derivable, and that is exactly the trap

`getFormulaSpace` (ADR-0004) reads the space out of the text: `p` → phase, `q` →
spectrum, `x`/`w` → wave, and null when the text names no space. Independently,
`varsFor(space, isBase)` deletes `in` from Base, so **a snippet containing `in`
is a parse error in Base** — not a preference, a compiler rule.

Between those two facts, "where can this snippet be pasted" is a total function
of the snippet's text. A reader who finds `Snippet` carrying no space, in a
codebase that derives the space everywhere else, will conclude the derivation was
forgotten and wire it back in. This document exists to say it was not forgotten.

## Why it is not used

**The dictionary does not insert anything.** Insertion happens in the completion
popup and nowhere else; the modal registers, edits, deletes, imports and exports.
A space badge or a space filter in a surface that cannot paste is decoration —
it answers a question ("could I paste this?") that the surface never asks.

**The place where a wrong-space snippet actually bites is the completion popup,
and v0.6.0 leaves it alone.** `autocomplete.svelte.ts` already filters *variables*
by the target's `vars` set, so editing a Wave stage hides `q` while still
offering a snippet whose body is `min(1,8/q)^.5`. That inconsistency is real and
is filed as an issue; closing it is one condition in `refresh()`. It is not
closed here because it is a separate behaviour change from the classification
rework, and bundling them would make the version's diff argue two cases at once.

**And the axis is not exclusive anyway.** `(q==1)+(q==2)*.7` is a legitimate Base
`A(q)` *and* a legitimate Spectrum stage source. `in*.5` is pastable in all three
spaces. A single-select classification built on the space would have to mislabel
one of those every time — which is the same defect ADR-0004 removed from stages,
reintroduced one layer up.

Tags carry what the enum was reaching for. `additive`, `filter`, `motion` are
statements of *purpose*, and purpose is the thing the text cannot yield and the
user can.

## The old category values are dropped, not migrated

There is no mapping table from `basic / spectrum / modulator / additive / q-map /
phase` to anything, because there is no target vocabulary to map into. On load
and on import the field is simply an unknown key and is ignored.

Promoting them to tags (`category:'additive'` → `tags:['additive']`) was
considered and rejected: it would seed every existing user's dictionary with a
vocabulary this decision just declared unfit, and the defaults it mostly labels
are being rewritten in the same version anyway.

Because only fields change and no key does, the storage key stays
`formulaLab.userSnippets.v1`. Bumping it to `.v2` would strand every snippet a
user wrote by hand — a far larger loss than the field being removed. The export
envelope's `version` does go to 2, since the shape on disk genuinely changed;
the reader still ignores it, and reads field by field, so a v1 file continues to
import cleanly with its `category` dropped on the way in.
