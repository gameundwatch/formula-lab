// Data-access: the system clipboard.

/** Copy text. Returns false when the browser blocks the write. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}
