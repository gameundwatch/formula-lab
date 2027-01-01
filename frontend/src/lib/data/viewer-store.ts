import type { ViewerKind } from '$lib/types'

export const VIEWERS_KEY = 'formulaLab.viewers.v1'

/** Every kind, in the order the + Viewer menu lists them. */
export const VIEWER_KINDS: readonly ViewerKind[] = [
  'waveform-2d',
  'waveform-3d',
  'spectral-amp',
  'spectral-phase',
  'spectral-amp-map',
  'spectral-phase-map',
  'waveform-stats',
  'waveform-polar',
  'spectral-contour',
  'spectral-interval',
]

/** The viewers shown before the user changes anything: the whole table at a glance. */
export const DEFAULT_VIEWERS: readonly ViewerKind[] = ['waveform-3d']

function isViewerKind(v: unknown): v is ViewerKind {
  return VIEWER_KINDS.includes(v as ViewerKind)
}

/**
 * The saved list, with unknown kinds and repeats dropped. An empty list is kept:
 * the user removed every viewer. Nothing saved, or a value that is not a list,
 * gives the default.
 */
export function loadViewers(): ViewerKind[] {
  try {
    const raw = localStorage.getItem(VIEWERS_KEY)
    if (raw !== null) {
      const parsed: unknown = JSON.parse(raw)
      if (Array.isArray(parsed)) return [...new Set(parsed.filter(isViewerKind))]
    }
  } catch {
    /* storage unavailable or unreadable */
  }
  return [...DEFAULT_VIEWERS]
}

export function saveViewers(kinds: readonly ViewerKind[]): void {
  try {
    localStorage.setItem(VIEWERS_KEY, JSON.stringify(kinds))
  } catch {
    /* storage unavailable: session-only */
  }
}
