import type { PngPixels } from '$lib/logic/serum-export'

/** Returns null if canvas is unavailable. */
export function encodePng(pixels: PngPixels): Promise<Blob | null> {
  const canvas = document.createElement('canvas')
  canvas.width = pixels.width
  canvas.height = pixels.height
  const ctx = canvas.getContext('2d')
  if (!ctx) return Promise.resolve(null)
  const image = ctx.createImageData(pixels.width, pixels.height)
  image.data.set(pixels.data)
  ctx.putImageData(image, 0, 0)
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'))
}
