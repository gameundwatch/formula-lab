---
status: accepted
---

# Two test runners, and the browser is never asked to match the bytes

v0.5.1 adds Playwright next to Vitest. Two runners in a solo project is a cost
that has to be paid back, and the line between them is not obvious from either
config file — so it is written here.

## Vitest owns the output, Playwright owns the paths

Vitest runs the pure core (`logic/`) and state units in jsdom. That is where
**DSP fidelity** lives: `generate.parity.test.ts` pins the generated samples
against the frozen origin, and CLAUDE.md §5 makes it the gate for any change
that moves the output.

jsdom cannot see the rest. Layout rectangles are always 0, so pointer
interactions cannot be reproduced; there is no AudioWorklet, no blob download,
no second page load. Every failure in that set is invisible to the runner that
is otherwise doing all the work — including ISSUE-002, whose closure condition
has been "a human opens real Safari" since v0.2.0.

So: **pure functions and state units = Vitest; things that only break in a
browser = Playwright.** A test that could run in Vitest belongs in Vitest — it
is seconds instead of a build plus a browser.

## The suite runs against `preview`, not `dev`

`vite.config.ts` serves dev at `/` and builds at `/formula-lab/`.
`player.svelte.ts` derives `WORKLET_URL` from `import.meta.env.BASE_URL`, so the
base difference is exactly the kind of bug that reaches Pages and nothing else.
The `webServer` command is therefore `pnpm build && pnpm preview`.

That alone is not the net, though — `vite preview` answers an unknown path with
`index.html` and a 200 (SPA fallback), so a mistyped worklet URL never shows up
as a 404. What actually catches it is counting `AudioWorkletNode`
constructions from an init script: if `addModule` fails, `attach()` never runs
and the count stays 0. Verified by breaking the URL on purpose before trusting
the assertion.

## Browser-side DSP is checked for sanity, not for equality

The obvious next step — recompute the wavetable in WebKit and diff it against
the Node parity fixture — is deliberately not taken.

`Math.sin` and `pow` are implementation-defined in ECMAScript; V8 and JSC differ
by 1–2 ULP. A `WaveStage` reads `in` from the previous sample, so the difference
recurses and can accumulate across 2048 samples. Meanwhile Serum **reads the
bytes of the exported `.wav`** and never recomputes anything, so cross-engine
agreement is inaudible to the only consumer that matters. Demanding 7-digit
agreement in a browser buys tolerance bookkeeping and no information.

What the browser is asked instead: no exception, no NaN/Inf, `|x| ≤ 1`, not all
zero. NaN reaches the `.wav` as 0 through the int16 conversion, so "most samples
are non-zero" catches the failures that matter — the ones where JSC's
`new Function` output is not slightly off but badly wrong.

**Discipline: a browser-side mismatch is never a reason to touch `generate.ts`.**
Doing so breaks Serum compatibility to satisfy a test that was never the
canonical one. The canonical output is `generate.parity.test.ts` in Node, and
only that.

## Chromium in CI; WebKit is a local, pre-release run

`--project=webkit` exists in the config but is not in the workflow. Playwright's
WebKit on Linux is a different media backend from the one Safari ships on
CoreAudio: `state === 'running'` there proves little about a Mac, in either
direction. macOS runners bill at ten times the Linux rate for a signal that is
still not real Safari. WebKit therefore runs locally before a release, and
Chromium runs on every push.

Consequently **ISSUE-002 keeps its manual closure condition**. Playwright
reduces how often a real device has to be touched, not the last time.
