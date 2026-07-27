---
status: accepted
---

# A formula's variable space is derived from its source, and the chain records it

Serum's formula language is **exclusive**: a formula is either time-domain
(`f(x)`) or harmonic (`A(q)`), never both, and the same is true of phase
formulas (`φ(p)`). Formula Lab reproduced that faithfully but never showed it —
`compile()` has always returned `spectral: usesQ(ast)` and `generate()` has
always branched on it (`generate.ts:97`), while the UI painted every variable
one colour and every Filter row one badge. The user could not tell which of two
very different operations a row was performing.

The obvious fix is to make the user declare it: add a third stage type and a
third "add" button, then validate the formula against the declared type. v0.4.0
does the opposite. **The space is read out of the formula text**, because the
formula text is where the answer already lives:

| space | claimed variables | rewrites | view |
|-------|-------------------|----------|------|
| `wave` | `x` `w` `y` `z` `in` | the waveform sample | `WaveView` |
| `spectrum` | `q` `y` `z` `in` | a harmonic's magnitude | `SpectrumView` |
| `phase` | `p` `y` `z` `in` | a harmonic's angle | `PhaseView` |

`p` and `q` are the same quantity — the harmonic index — under two names, which
is exactly why the text is sufficient: whichever name is present names the
space. Adding a stage no longer binds it to anything; typing `q` makes the row a
Spectrum stage, and the badge, the colours and the permitted variables follow.

Three things fall out of this that a reader would not derive from the code.

## The stage's type is still persisted, and it is what `generate()` dispatches on

Deriving the space from the text is not total. `in*.5`, `.25`, `y*.5` and the
empty string name no space at all, and the first two are legitimate formulas —
`.25` as a Phase stage rotates every harmonic by 90°, and as a Wave stage it is
a DC offset. **Those are different sounds for identical text**, so the text
cannot be the only input.

So `Stage.type` remains in the contract, holding the last space that was
determined, and `generate()` dispatches on it rather than on `usesQ`. Two
writers touch it — editing the formula (re-derives) and clicking the badge
(cycles) — and the rule between them is simply that **the last action wins**.
There is no pin flag: a pinned row would need its own UI to explain and unpin
itself, and the state it protects is one keystroke away from being restated.

The cost is that two rows with the same text can be different stages. That is
the honest shape of the domain, and the badge is on screen to show it.

## The spaces are exclusive, so `x` in a Spectrum formula is an error

`generate()` used to call spectral formulas with `x` and `w` bound to `0`
(`generate.ts:66`, `:108`). A formula mixing `x` into an `A(q)` expression
therefore compiled, ran, and silently evaluated part of itself as zero — the
same class of invisible failure this ADR exists to remove, one level down. The
zero-binding is deleted and the variable sets are made disjoint; a cross-space
variable is now an unknown identifier at compile time.

This is the one part of v0.4.0 that can reject a formula which runs today. It
is deliberate: such a formula was never doing what it appeared to.

## Old serialized stage types are rejected, not remapped

`type:'filter'` and `type:'phaser'` are no longer valid values, and
`parseStage()` drops what it cannot validate — so chain stages in presets,
share links and localStorage written before v0.4.0 are **not loaded**. The base
formula still is.

Remapping was considered and rejected. A faithful remap has to consult the
formula (`filter` + no `q` → `wave`, otherwise `spectrum`) or it changes the
sound: read as a Spectrum stage, the old time-domain `sin(in*pi)` compiles
without complaint and maps magnitudes instead of samples. The alternative —
name-only remapping — is the worst of the three, because it is the one that
fails silently. Between "keep old links working" and "never change a preset's
sound behind the user's back", v0.4.0 chose the second, and the app is early
enough in public life (v0.3.1) for the first to be affordable.

`generate.parity.test.ts` case C carries a `{type:'filter', src:'sin(in*pi)'}`
stage for this reason relabelled to `type:'wave'`. Its expected values do not
change — the branch it takes is the same time-domain path as before — and that
is the check that the relabelling is a rename and not a change of sound.

## Rejected alternatives

- **Declared type, validated formula** (the roadmap's original "+Distortion"
  button) — the intent is recorded and errors are precise, but it keeps the
  binding the user complained about: choosing the row's kind before writing the
  formula, and re-creating the row to change one's mind.
- **Fully derived, `type` removed from the contract** — the smallest state, and
  old presets would survive by having their type ignored, but constant-valued
  phase formulas become inexpressible.
- **Naming the kinds `Distortion` / `Filter` / `Phaser`** — familiar effect
  names, but they describe intents rather than spaces, and `Distortion` cannot
  honestly cover `sin(in*pi)`. The chosen names each pair with the view that
  displays what the stage rewrites.
- **Colouring `in` per the row's space** — `in` genuinely means a sample, a
  magnitude or an angle depending on the row, and following the badge colour
  would show that. Rejected as a distinction too fine to be worth a colour rule
  that changes under the reader; `in` shares the neutral colour of `y` and `z`.
