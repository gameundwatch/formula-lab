// Service: preset use cases. Composes data/preset, data/share-link,
// data/file-io and data/clipboard. Never imports app — arguments in, values out
// (ADR-0002).

import { copyText } from '$lib/data/clipboard'
import { downloadText, readTextFile, sanitizeFilename } from '$lib/data/file-io'
import {
  buildPreset,
  loadWorkingState,
  parsePreset,
  presetToJson,
  URL_SAFE_LIMIT,
} from '$lib/data/preset'
import { encodePresetToHash, parsePresetFromHash } from '$lib/data/share-link'
import { loadSnippets } from '$lib/data/snippet-store'
import type { Preset, Snippet, Stage } from '$lib/types'

const PRESET_FILE_FALLBACK = 'formula-lab-preset'

/** Write the current Base/Chain out as a .formula.json download. */
export function savePreset(name: string, base: string, chain: Stage[]): void {
  const preset = buildPreset(name, base, chain)
  const filename = `${sanitizeFilename(name) || PRESET_FILE_FALLBACK}.formula.json`
  downloadText(presetToJson(preset), filename)
}

/**
 * Read a preset from a user-supplied file. The name falls back to the filename
 * when the preset carries none. Returns null if the file is not a valid preset.
 */
export async function loadPreset(file: File): Promise<Preset | null> {
  const preset = parsePreset(await readTextFile(file))
  if (!preset) return null
  if (preset.name) return preset
  const fromFilename = file.name.replace(/\.formula\.json$/i, '').replace(/\.json$/i, '')
  return { ...preset, name: fromFilename }
}

export interface ShareResult {
  ok: boolean
  tooLong: boolean
  url: string
  clipboard: boolean
}

/**
 * Reflect the preset into the address-bar hash (no history entry) and copy the
 * share URL. `tooLong` signals the caller to suggest saving to a file instead.
 */
export async function sharePreset(
  name: string,
  base: string,
  chain: Stage[],
): Promise<ShareResult> {
  const encoded = encodePresetToHash(buildPreset(name, base, chain))
  const url = `${location.origin + location.pathname}#p=${encoded}`
  if (url.length > URL_SAFE_LIMIT) return { ok: false, tooLong: true, url, clipboard: false }
  history.replaceState(null, '', `#p=${encoded}`)
  // clipboard blocked: the URL is still in the address bar, so this is not a failure
  return { ok: true, tooLong: false, url, clipboard: await copyText(url) }
}

export interface InitialState {
  snippets: Snippet[]
  /** null = nothing to restore; the store keeps its defaults. */
  restored: { base: string; chain: Stage[]; name: string | null } | null
  /** A shared link is authoritative and should be written back to localStorage. */
  fromShareLink: boolean
}

/** Resolve what the app opens with: share link > saved working state > defaults. */
export function loadInitialState(): InitialState {
  const snippets = loadSnippets()

  const shared = parsePresetFromHash()
  if (shared) {
    return {
      snippets,
      restored: { base: shared.base, chain: shared.chain, name: shared.name || null },
      fromShareLink: true,
    }
  }

  const saved = loadWorkingState()
  if (saved) {
    // the working state carries no name — leave the current one alone
    return { snippets, restored: { ...saved, name: null }, fromShareLink: false }
  }
  return { snippets, restored: null, fromShareLink: false }
}
