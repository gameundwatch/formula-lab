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
import type { Preset, SignalOutputs, Snippet, Stage } from '$lib/types'

const PRESET_FILE_FALLBACK = 'formula-lab-preset'

export function savePreset(
  name: string,
  base: string,
  chain: Stage[],
  output?: SignalOutputs,
): void {
  const preset = buildPreset(name, base, chain, output)
  const filename = `${sanitizeFilename(name) || PRESET_FILE_FALLBACK}.formula.json`
  downloadText(presetToJson(preset), filename)
}

/**
 * The name falls back to the filename when the preset carries none. Returns
 * null if the file is not a valid preset.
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
 * Writes the hash without a history entry. `tooLong` signals the caller to
 * suggest saving to a file instead.
 */
export async function sharePreset(
  name: string,
  base: string,
  chain: Stage[],
  output?: SignalOutputs,
): Promise<ShareResult> {
  const encoded = encodePresetToHash(buildPreset(name, base, chain, output))
  const url = `${location.origin + location.pathname}#p=${encoded}`
  if (url.length > URL_SAFE_LIMIT) return { ok: false, tooLong: true, url, clipboard: false }
  history.replaceState(null, '', `#p=${encoded}`)
  return { ok: true, tooLong: false, url, clipboard: await copyText(url) }
}

export interface InitialState {
  snippets: Snippet[]
  restored: {
    base: string
    chain: Stage[]
    name: string | null
    output?: SignalOutputs
  } | null
  fromShareLink: boolean
}

/** Share link > saved working state > defaults. */
export function loadInitialState(): InitialState {
  const snippets = loadSnippets()

  const shared = parsePresetFromHash()
  if (shared) {
    return {
      snippets,
      restored: {
        base: shared.base,
        chain: shared.chain,
        name: shared.name || null,
        output: shared.output,
      },
      fromShareLink: true,
    }
  }

  const saved = loadWorkingState()
  if (saved) {
    return { snippets, restored: { ...saved, name: null }, fromShareLink: false }
  }
  return { snippets, restored: null, fromShareLink: false }
}
