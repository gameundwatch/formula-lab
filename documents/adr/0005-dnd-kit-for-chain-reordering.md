---
status: accepted
---

# Chain reordering moves to dnd-kit, and the stage id never reaches the contract

CLAUDE.md §3 lists heavy UI libraries among the things this project deliberately
does not install. This decision adds one anyway, so the reason has to be better
than "reordering was fiddly".

The reordering that shipped in v0.4.0 works: a grip toggles `draggable`
imperatively, the whole list accepts the drop, and `gapAt()` finds the insertion
point from the row midpoints. What it cannot do is **show the result before it
happens**. Rows do not move while dragging; a dashed skeleton stands in for the
outcome, and on drop the list changes in a single frame. Nothing animates, so
the eye has no way to follow which row went where — the complaint that started
v0.4.1.

Making rows shift live is not what needs a dependency. `gapAt()` already solves
the hard part (the rows are of unequal height — an open row moves its formula to
a second grid line, `.summary-row.open > .fx-field`), `insertAt` already exists, and the visual
difference is a `translateY` per row plus a transition. Roughly sixty lines,
zero dependencies, and a mock of it was built and accepted before this decision
was taken.

**The dependency buys the second interaction, not the first.** HTML5 drag and
drop cannot be operated from a keyboard at all, and it announces nothing.
`@dnd-kit/dom` ships `KeyboardSensor` and its `Accessibility` plugin in
`defaultPreset`, so mounting the provider makes the chain reorderable by
`Space` / arrow keys and readable by a screen reader on the same day the motion
lands. Writing that by hand is a different order of work from the sixty lines:
a focus model, a pickup/commit/cancel state machine, an `aria-live` region and
its wording. Sixty lines of motion was worth writing ourselves; this is not.

Two consequences a reader would not derive from the code follow.

## The stage id is runtime state, held in a `WeakMap`

`createSortable({ id, index })` requires a `UniqueIdentifier` (`string | number`)
that survives reordering. `Stage` is `{ type, src, isMuted }` and has no such
field.

It does not gain one. `Stage` and `Preset` are the contract — they are what
presets, share links and localStorage carry — and an id in that shape would have
to be generated on parse, validated on import, and reconciled when two presets
with overlapping ids meet on a paste. None of that serves the domain; it serves
a drag library.

Instead a module-level `WeakMap<Stage, string>` mints an id on first sight. This
is sound because stage objects are already stable under both operations that
matter: `setStageSrc()` mutates in place (`state.svelte.ts:82`) and reordering
splices the same objects. `{#each app.chain as stage, i (stage)}` has keyed on
that identity since ADR-0003, for the same reason — the Editor keeps the formula
in local state, so the component must travel with the stage.

This is the rule CLAUDE.md §2 states as "separate types from state", applied
where it is least obvious: an id looks like part of a thing's identity, but a
`Wavetable` looks like part of a preset too, and neither is persisted.

## Picking up a stage closes its editor, which requires a third `EditTarget`

An open row is several times the height of a closed one. dnd-kit handles unequal
heights, so dragging one is possible — it is just unpleasant, a large expanded
block sliding over small ones, with the rows below making way for a gap that
will not stay that size once the editor closes.

So a pickup collapses the row it grabs. There was no way to express that:
`EditTarget` is `{kind:'base'} | {kind:'stage', i}` and something is always open.
Falling back to `{kind:'base'}` would close the dragged row by expanding the Base
row instead, moving the list under the pointer mid-drag. `EditTarget` therefore
gains `{kind:'none'}`. It lives in `types/` next to the contract but is not part
of it — no `Preset` field references it, and nothing serializes it.

## The screen reader wording is ours, and it is English

dnd-kit's default announcement is `Picked up draggable item ${source.id}`, which
would read the internal `stage-3` aloud. The four callbacks are replaced so the
announcement names what the user cares about — `Picked up Spectrum stage,
position 2 of 4.` The id stays internal and stays meaningless.

These strings are English while the rest of the UI is still Japanese. That is
deliberate: v0.5.0 removes the Japanese from the UI, and there is no value in
translating four strings twice.

## The row is the drag feedback element, so `transition: all` is now forbidden on it

No `DragOverlay` is used — the rows are full width, so dnd-kit's in-place
transform is enough. The consequence is that the row *itself* is what gets picked
up: dnd-kit sets `data-dnd-dragging` on it and injects

```css
[data-dnd-dragging] {
  position: fixed !important;
  top:  var(--dnd-top,  0px) !important;
  left: var(--dnd-left, 0px) !important;
  transition: var(--dnd-transition) !important;
}
```

`--dnd-transition` is copied from the element's own computed transition, with
only the entries that *start with* `transform` / `translate` / `scale` filtered
out. `.summary-row` had `transition: .13s` — the shorthand for `all` — which
survives that filter. So `top` and `left` became animatable on the feedback
element, and since the injected rule falls back to `0px`, every pickup animated
the row in from the viewport's top-left corner over 130ms.

The fix is to name the properties (`border-color`, `background-color` — what
hover and `.open` actually change). The rule this leaves behind: **an element
dnd-kit can pick up must never use `transition: all`,** including the `transition:
<time>` shorthand that means it. This is not visible from either side alone —
the CSS looks harmless, and the library's filter looks like it already handles it.

## What the tests can and cannot reach

The keyboard reordering test (`SignalCard.reorder.test.ts`) drives grip → dnd-kit
→ `moveStage` → re-render with nothing but `KeyboardEvent`s, and the pointer path
goes through the same `Sortable`, so most of the wiring is covered by proxy.

Two things it cannot see, both because jsdom has no layout engine:

- **Geometry.** Every rect is zero, so the test stubs a stack of row boxes. It
  also has to give the rows' *ancestors* a box: jsdom reports `overflow` as `''`
  rather than `visible`, so dnd-kit believes every ancestor clips and measures
  nothing.
- **Anything visual.** The `transition: all` defect above lived entirely in
  computed style and was invisible to a green test run. Only Playwright (v0.5.1)
  will close that.

The test also stubs `ResizeObserver`, `IntersectionObserver`, `matchMedia`,
`getAnimations` and `animate` — dnd-kit builds the first one while its module is
still being imported, which is why the stubs are hoisted above the imports.
`animate().finished` in particular must resolve, or the drag feedback clone
outlives the drop and the assertions see one row too many.

## Rejected alternatives

- **Animate the commit only** (`animate:flip` on the keyed each — one line, no
  dependency). It removes the teleport but not its cause: the user still commits
  a reorder before seeing it, and still reads a skeleton to predict it. It was
  built as a mock and compared side by side against live shifting; live shifting
  was chosen.
- **Live shifting written by hand, keyboard support deferred.** The cheapest
  path to the accepted motion, and the one this project's stated preferences
  point at. Rejected because keyboard reordering and announcements were wanted
  within v0.x regardless, and deferring them means paying for the interaction
  twice — once in pointer code, once again when a11y arrives — while dnd-kit
  gives the second for the price of the first.
- **`Stage.id` in the contract.** Would make the sortable id trivially available
  and survive serialization, at the cost of id generation in `parseStage()`,
  wider share links, and collision handling on import. v0.4.0 had already broken
  chain compatibility, so the break would have been cheap here — the reason to
  refuse is that it is state, not contract, not that it was expensive.
- **Playwright for the reordering itself.** jsdom cannot test pointer dragging
  (every rect is zero), so the pointer path stays unverified by CI. Playwright
  would cover it, and is wanted for stronger reasons — WebKit's AudioWorklet
  (ISSUE-002), export bytes, engine-level DSP parity — which is why it is
  scheduled as v0.5.1 rather than smuggled in behind a reordering change. What
  v0.4.1 tests instead is the keyboard path, which needs only `KeyboardEvent`s
  and exercises the same `Sortable` wiring.
