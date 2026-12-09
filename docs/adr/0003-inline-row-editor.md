---
status: accepted
---

# The Editor lives inside the Base/Stage row, and exactly one row is always open

Until v0.2.1 the Editor sat in a second column beside the signal card, so every
formula had **two** input surfaces: the one-line `SummaryInput` in its row and
the multi-line `Editor` next to it. Users reach for the row — it is where the
formula is — and then wonder why the editing affordances are somewhere else.
The Editor pane is therefore removed and the row *becomes* the editor: collapsed
it shows the canonical one-line formula, focused it expands in place into the
formatted multi-line surface. Two consequences of that are not derivable from
the code and are recorded here.

## We do not collapse on blur

The obvious reading — and what `docs/milestones/v0.3.0.md` originally said — is "focus
expands the row, blur collapses it". It is wrong for an editor that expands
**in place**.

Focus moves on `mousedown`. If blur collapses, then clicking a row *below* the
open one collapses the open row at `mousedown`, the layout shifts upward by the
height of the editing surface, and `mouseup` lands on a different row than the
one under the pointer when the gesture started. The click resolves to the common
ancestor, or to the wrong stage. The more stages in the chain, the more often it
happens.

So collapsing is driven by *opening another row*, never by losing focus.
Exactly one row is open at all times; the card opens with Base expanded. The
layout only changes after a click has fully resolved.

Two things fall out of this:

- **`EditTarget` survives.** With focus able to leave the card while a row stays
  open, "which row is open" cannot be represented by DOM focus. It remains
  domain state in `state.svelte.ts`, and the ledger keeps the term.
- Behaviour-checklist item 4 ("the Editor opens with Base on startup") holds
  unchanged, which it would not under blur-to-collapse.

## Collapsed rows show the canonical one-line form, not the formatted first line

A formula's model is **canonical**: `unformatFormula` strips all whitespace, and
that is what is persisted, shared and pasted into Serum. Line breaks exist only
in the Editor's local display state. "Show the first line while collapsed" is
therefore not a summary of the formula — it is wherever `formatFormula` happened
to break, which for the default Base is `(q==1)` (of 14 lines) and for a typical
filter is `in*(`. Neither identifies the formula or allows one row to be
compared against another.

The cost is a caret remap: the collapsed text and the expanded text are the same
characters with different whitespace, so a caret index has to be translated by
counting non-whitespace characters across the boundary. That is a few lines in
`logic/format.ts` and buys click-to-caret on a collapsed row, which is the
reason collapsed rows stay real textareas rather than becoming read-only
displays.

## Three consequences of editing in place

- **The formatted text is component-local, and re-seeded only from outside.**
  The row holds the multi-line display text locally and commits the unformatted
  form on every keystroke. Re-seeding it from the model on every change would
  rewrite what is being typed, so it is re-seeded only when the model changes
  from *outside* the row — a preset load, another row's edit — or when the row
  opens or closes.
- **A row opens on click, not on focus.** A pointer press places the caret
  itself, and `focus` fires first; opening there would expand the row before
  `selectionStart` is the character the user aimed at. Focus arriving any other
  way (keyboard, programmatic) opens immediately.
- **The textarea is transparent and sits on top of the highlighted `<pre>`.**
  That is what makes one surface out of two elements, and it also means the
  textarea swallows every pointer event aimed at the markup underneath. Alt+drag
  number scrubbing therefore turns the textarea's pointer events off while Alt
  is held, so `mousedown` reaches the `.tk-num` spans.

## Rejected alternatives

- **Drawer under the row** (row stays put, editor opens beneath it) — no layout
  shift under the pointer and the chain stays readable, but the formula is again
  visible in two places, which is the problem v0.3.0 exists to remove.
- **Floating overlay over the row** — zero layout shift, but it hides the rows
  below, reads as a popup rather than as the row itself, and reintroduces the
  blur-to-dismiss problem it was meant to avoid.
- **Read-only collapsed rows** — smallest diff, but it drops "direct editing in
  the row" and puts the caret at a fixed position regardless of where the user
  clicked.
- **Not formatting on expand** (keep the canonical one line, format only on
  Shift+Alt+F) — removes the caret remap entirely, but an editor that opens to a
  single horizontally-scrolling line is not worth expanding into.
