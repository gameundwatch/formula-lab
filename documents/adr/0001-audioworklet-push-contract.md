---
status: accepted
---

# Preview audio moves to AudioWorklet, and the player contract inverts to push

The preview engine ran on a `ScriptProcessorNode` whose `onaudioprocess`
callback executed on the **main thread** and *pulled* live values out of the app
state on every block (`PlayerParams.getTable/getFreqHz/getPos`). That single
fact caused both ISSUE-001 (audio dropout while scrubbing, because a 40 ms
`generate()` starves the audio callback) and ISSUE-002 (Safari never fires
`onaudioprocess` reliably). We move playback to an **AudioWorklet**, which runs
on the audio thread and therefore **cannot read app state at all** — so the
contract inverts from pull to push.

## Considered options

- **AudioWorklet only** (chosen). Fixes ISSUE-002 outright and ISSUE-001
  structurally: when the main thread blocks, the worklet keeps rendering the
  *previous* wavetable instead of starving. What remains is UI jank and a small
  delay before an edit becomes audible — not dropout.
- **Also move `generate()` to a Web Worker.** Rejected for this version: it
  makes wavetable generation asynchronous, which breaks the `$derived` wavetable
  in `state.svelte.ts` and forces every view to be redesigned. Still open as a
  future step.
- **Also throttle number-scrub to `requestAnimationFrame`.** Rejected for this
  version: it addresses rendering cost, not audio, and belongs with the
  visualisation work.
- **Swap in a DSP library (dsp.js etc.).** Rejected — see ISSUE-001. It can only
  replace the FFT; the main-thread blocking structure is unchanged, and it would
  break DSP parity.

## How the push contract is shaped

- **Driver: one `$effect` in `App.svelte`** calling `player.sync()`. `sync()`
  reads the `PlayerParams` getters, so Svelte tracks them automatically — no
  polling loop, and the params object keeps its current shape.
- **`pos` / `noteHz` travel as `AudioParam`s**; only the wavetable travels by
  `postMessage`, sent as-is (no transfer, no flattening). A 2 MiB structured
  clone costs a few ms against the `generate()` call that precedes it — noise.
- **The Scan/LFO feature is deleted** (it was unused; see the roadmap). Its
  `onScanPos` callback was the *only* worklet → main channel, so communication is
  now strictly one-way.
- **`isPlaying` becomes `$state` inside `player.svelte.ts`.** The old mirrored
  `playing` flag in `App.svelte` silently depended on `start()` setting its flag
  synchronously before its first `await`; that dependency disappears with the
  rewrite rather than being preserved.

## Consequences that are not obvious from the code

- **What WebKit actually requires is that `resume()` run inside the user
  gesture** — not that the node be constructed there. The first implementation
  of this ADR got that wrong: it published `this.ac` only *after*
  `addModule()` resolved, so between page load and the module arriving there was
  no context for Play to resume, and the unlock landed outside the gesture.
  On localhost that fetch takes a millisecond and the window never opens; over
  the network it does, and Safari played silence while the button read ■ Stop.
  The order is therefore: create the AudioContext **synchronously**, publish it,
  resume it in the gesture, and attach the AudioWorkletNode whenever the module
  turns up. `addModule()` is still kicked off at startup, but only to make the
  attach immediate in the common case — correctness no longer depends on it.
- **The worklet is pre-built by a separate Vite lib-mode build into `public/`**
  (`vite.worklet.config.ts`, wired to `predev`/`prebuild`). This is not
  ceremony. Measured on this project with Vite 8:
  - `?worker&url` — build emits a correct self-contained IIFE, but **dev serves
    an ES module with live `import` statements** (plus an injected
    `vite/client/env.mjs` import). AudioWorklet scope does not support module
    imports in Safari, so dev would be broken.
  - `new URL('./x.ts', import.meta.url)` — dev serves correct transpiled JS with
    zero imports, but **build inlines the raw, untranspiled TypeScript as a
    `data:video/mp2t;base64,` URL**. Production would be broken.
  - esbuild — would work, but Vite 8 ships rolldown/oxc and esbuild is *not*
    installed; adopting it means a new dependency.
  Vite's own lib mode (`formats: ['iife']`, `outDir: 'public'`) produces an
  import-free bundle in ~6 ms with no new dependency, and `public/` resolves
  under `import.meta.env.BASE_URL` in both dev and the GitHub Pages build.
- **What is cached is the AudioContext *promise*, not the context.** `ensure()`
  can be called again while `addModule()` is still in flight, or after it has
  failed, and every call has to join the same attempt: Safari caps how many
  AudioContexts one page may hold, so building a second one costs the session
  its audio.
- **The render loop lives in `logic/dsp/playback.ts`**, not in the processor
  file, so it can be unit-tested against the old `ScriptProcessorNode` loop as a
  reference. Rewriting untested DSP would violate the project's first priority
  (CLAUDE.md §1).
- **ISSUE-002 cannot be closed by CI.** Only a real Safari device proves it; the
  issue stays open until then.
