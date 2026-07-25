// Service: snippet dictionary file I/O. Composes data/snippet-store with
// data/file-io (ADR-0002).

import { downloadText, readTextFile } from '$lib/data/file-io'
import { exportSnippetsJson, type ImportResult, importSnippets } from '$lib/data/snippet-store'
import type { Snippet } from '$lib/types'

const SNIPPET_FILENAME = 'formula-lab-snippets.json'

/** Download the dictionary as JSON. */
export function exportSnippets(snippets: Snippet[]): void {
  downloadText(exportSnippetsJson(snippets), SNIPPET_FILENAME)
}

/** Merge a user-supplied JSON file into the dictionary. */
export async function importSnippetsFromFile(
  file: File,
  current: Snippet[],
): Promise<ImportResult> {
  return importSnippets(await readTextFile(file), current)
}
