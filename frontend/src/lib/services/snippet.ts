import { downloadText, readTextFile } from '$lib/data/file-io'
import { exportSnippetsJson, type ImportResult, importSnippets } from '$lib/data/snippet-store'
import type { Snippet } from '$lib/types'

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
