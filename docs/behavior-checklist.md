# Behavior checklist

"Action → expected result" list. The reference for regression-checking UI
changes (single-page app). 日本語版: `ja-JP/behavior-checklist.md`.

## Init / load
1. Open the page → the default Base loads and the 4 canvases render waveform/
   spectrum/phase.
2. URL with `#p=` → restore the Base/Chain/preset-name from the hash (takes
   precedence over localStorage).
3. Reopen without a hash → restore the last Base/Chain from localStorage.
4. On boot the Base row is open (exactly one row is always open).

## Base formula editing
5. Click a character in the Base row → the row expands in place into the editor
   and the caret lands on the character clicked. Any other row collapses.
6. Edit the formula → highlight updates, waveform re-evaluates. A collapsed row
   is still directly editable as a single line.
7. Invalid formula → Japanese error in `#err`.
8. Formula with `q` → FFT/additive (spectral) mode; without `q` → time domain
   (shown in the modebadge).
9. Shift+Alt+F → the formula is pretty-printed.
10. Tab → indent / Shift+Tab → outdent (line-wise over the selection, selection
    preserved).
10b. Esc → closes the completion popup if open, otherwise leaves the field (the
    row stays open).
11. Alt+drag (over a number) → number-scrub updates the waveform.
12. While typing → completion candidates appear and can be inserted (filtered by
    the target's allowed variables).

## Chain (Filter / Phaser stages)
13. + Filter → adds a filter stage and opens that row.
14. + Phase → adds a phaser stage.
15. Click a character in a stage row → that row opens and the Base row collapses.
    Mute / ✕ / the char count do not move when a row expands.
16. Mute → the stage is excluded, the waveform changes.
17. Delete → removes it (falls back to Base if it was open).
18. Drag the grip → the dragged row's Editor closes and the rows around it make
    way live; releasing commits the order and re-evaluates.
18b. Tab to the grip → Space picks it up, ↑↓ move it, Space commits / Esc cancels.
    Announced as `Picked up Spectrum stage, position 2 of 4.` ([`reorder-announcement-names-stage`](codifier/index.html#reorder-announcement-names-stage)).

## Preview / playback
19. Position → the current-frame waveform updates; the number right of the slider changes.
20. Frames change → frame count changes, table3d regenerates.
21. Note change → the preview pitch changes.
22. ▶ Play in **Safari** → sound is produced (ISSUE-002). Not verifiable in CI —
    check on a real device via `pnpm build && pnpm preview --host`.
23. Play (round icon) → Web Audio preview, the icon becomes Stop.
24. Stop → stops, returns to Play.
25. Spectrum zoom change → the displayed range changes.
26. Drag table3d → the 3D view rotates.

## Export / preset
27. Export .wav → downloads a wav with the clm chunk.
28. Export .png → downloads a 2048×256 png.
29. Save → downloads the Base/Chain JSON.
30. Load → restores Base/Chain from JSON (name falls back preset-name → filename).
31. Share → copies the URL to the clipboard and updates the hash.
32. preset name → reflected in save/share.
33. reseed → the RNG waveform changes.
34. ~~Refresh ↵ → re-evaluates.~~ Removed in v0.7.0 (saving already runs on every edit). Numbering is kept.

## Snippet dictionary (modal)
35. Snippets → the modal shows the dictionary list.
36. Add → saves a new snippet, reflected in completion.
37. Edit/delete → saved to localStorage, reflected in completion.
38. Export → downloads the snippet JSON.
39. Import → merges JSON (shows added/updated/skipped counts).
40. Close / Esc / overlay click → the modal closes.
41. Alt+drag a number continuously **while playing** → the sound does not drop
    out (ISSUE-001).
