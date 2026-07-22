// Data-access: preset sharing via URL hash (base64url) + clipboard.
import type { Preset } from '$lib/types'
import { parsePreset, presetToCompactJson, URL_SAFE_LIMIT } from './preset'

/** base64url over UTF-8 (no external deps). */
export function b64urlEncode(str: string): string {
  const bytes = new TextEncoder().encode(str)
  let bin = ''
  for (const b of bytes) bin += String.fromCharCode(b)
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function b64urlDecode(s: string): string {
  s = s.replace(/-/g, '+').replace(/_/g, '/')
  while (s.length % 4) s += '='
  const bin = atob(s)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return new TextDecoder().decode(bytes)
}

export function encodePresetToHash(preset: Preset): string {
  return b64urlEncode(presetToCompactJson(preset))
}

/** Read a preset from a URL hash (#p=...). Returns null if absent/malformed. */
export function parsePresetFromHash(hash: string = location.hash): Preset | null {
  const m = /[#&]p=([^&]+)/.exec(hash)
  if (!m) return null
  try {
    return parsePreset(b64urlDecode(m[1]))
  } catch {
    return null
  }
}

export interface ShareResult {
  ok: boolean
  tooLong: boolean
  url: string
  clipboard: boolean
}

/**
 * Reflect the preset into the address-bar hash (no history entry) and copy the
 * share URL to the clipboard. `tooLong` signals the caller to suggest file save.
 */
export async function copyShareUrl(preset: Preset): Promise<ShareResult> {
  const encoded = encodePresetToHash(preset)
  const url = location.origin + location.pathname + '#p=' + encoded
  if (url.length > URL_SAFE_LIMIT) {
    return { ok: false, tooLong: true, url, clipboard: false }
  }
  history.replaceState(null, '', '#p=' + encoded)
  try {
    await navigator.clipboard.writeText(url)
    return { ok: true, tooLong: false, url, clipboard: true }
  } catch {
    // clipboard blocked: URL is still in the address bar
    return { ok: true, tooLong: false, url, clipboard: false }
  }
}
