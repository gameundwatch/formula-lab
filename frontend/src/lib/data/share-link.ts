// Data-access: preset <-> URL hash codec (base64url). Copying the share URL is
// a composition and lives in services/preset.ts (ADR-0002).
import type { Preset } from '$lib/types'
import { parsePreset, presetToCompactJson } from './preset'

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
