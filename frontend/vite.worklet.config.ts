import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

// The AudioWorklet processor is built on its own, into public/, because the file
// handed to addModule() must contain zero import statements in BOTH dev and
// production — AudioWorklet scope has no module imports in Safari, and neither
// `?worker&url` (dev serves live ESM) nor `new URL(..., import.meta.url)`
// (build inlines raw TypeScript as a data: URL) satisfies that. See ADR-0001.
export default defineConfig({
  resolve: {
    alias: { $lib: fileURLToPath(new URL('./src/lib', import.meta.url)) },
  },
  build: {
    outDir: 'public',
    emptyOutDir: false,
    lib: {
      entry: 'src/lib/data/wavetable-processor.ts',
      formats: ['iife'],
      name: 'wavetableProcessor',
      fileName: () => 'wavetable-processor.js',
    },
  },
})
