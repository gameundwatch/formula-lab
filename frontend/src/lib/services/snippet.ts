import { downloadText, readTextFile } from '$lib/data/file-io'
import {
  DEFAULT_SNIPPETS,
  exportSnippetsJson,
  type ImportResult,
  importSnippets,
} from '$lib/data/snippet-store'
import type { Snippet } from '$lib/types'

export type { ImportResult } from '$lib/data/snippet-store'
export { normalizeTags } from '$lib/data/snippet-store'

const SNIPPET_FILENAME = 'formula-lab-snippets.json'

export function exportSnippets(snippets: Snippet[]): void {
  downloadText(exportSnippetsJson(snippets), SNIPPET_FILENAME)
}

export async function importSnippetsFromFile(
  file: File,
  current: Snippet[],
): Promise<ImportResult> {
  return importSnippets(await readTextFile(file), current)
}

/** Pure: call it to preview the counts, keep `snippets` only once confirmed. */
export function restoreDefaultSnippets(current: Snippet[]): ImportResult {
  return importSnippets(JSON.stringify(DEFAULT_SNIPPETS), current)
}
