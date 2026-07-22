// Data-access: file download / upload (Blob + anchor / FileReader).
export function sanitizeFilename(s: string): string {
  return (s || '')
    .trim()
    .replace(/[^\w\-. ]+/g, '_')
    .replace(/\s+/g, '_')
    .slice(0, 80)
}

/** Trigger a browser download of the given bytes/text. */
export function downloadBlob(data: BlobPart, filename: string, mime: string): void {
  const blob = new Blob([data], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function downloadText(text: string, filename: string, mime = 'application/json'): void {
  downloadBlob(text, filename, mime)
}

/** Read a picked File as text. */
export function readTextFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsText(file)
  })
}
